import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { spawn, type ChildProcessByStdio } from 'node:child_process';
import type { Readable, Writable } from 'node:stream';
import sharp from 'sharp';
import type { ImageNeed } from '../lib/content';

export const STYLE_GUIDE = {
  'realistic-soft': {
    seed: 1001,
    text: 'soft realistic photo-like illustration, gentle lighting, pastel plain background, single centered subject, clean edges, child-friendly, no text',
  },
  'cute-cartoon': {
    seed: 2002,
    text: 'cute flat cartoon illustration, thick soft outlines, rounded shapes, bright pastel colors, plain background, single centered subject, no text',
  },
} as const;

export const buildPrompt = (n: Pick<ImageNeed, 'prompt' | 'style' | 'label'>) =>
  `${n.prompt}, ${STYLE_GUIDE[n.style].text}`;

export interface ImageResult { data: Buffer; source: string; placeholder?: boolean }
export interface ImageAdapter {
  generate(prompt: string, seed: number, need: ImageNeed): Promise<ImageResult | null>;
}

const PALETTE = ['#FFADAD', '#FFD6A5', '#FDFFB6', '#CAFFBF', '#9BF6FF', '#A0C4FF', '#BDB2FF', '#FFC6FF'];
const hue = (s: string) => PALETTE[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
const esc = (s: string) => s.replace(/[<>&]/g, '');

interface LocalWorker { proc: ChildProcessByStdio<Writable, Readable, null>; lines: AsyncIterator<string> }
let worker: LocalWorker | undefined;

async function getWorker(): Promise<LocalWorker> {
  if (worker) return worker;
  const dir = path.resolve(__dirname, '..', 'tts-local');
  const proc = spawn('uv', ['run', '--project', dir, 'python', path.join(dir, 'image_worker.py')], {
    stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  });
  const lines = readline.createInterface({ input: proc.stdout })[Symbol.asyncIterator]();
  const first = await lines.next();
  if (first.done || !JSON.parse(first.value).ready) {
    throw new Error('Worker ảnh local không khởi động được (đã `hf auth login` và chấp nhận điều khoản FLUX.1-schnell chưa?)');
  }
  proc.on('exit', () => { worker = undefined; });
  worker = { proc, lines };
  return worker;
}

export function closeLocalImageWorker() { worker?.proc.stdin.end(); worker = undefined; }

export const adapters: Record<string, ImageAdapter> = {
  /** local: FLUX.1-schnell chạy trên GPU qua project uv `tools/tts-local`. */
  local: {
    async generate(prompt, seed, need) {
      const w = await getWorker();
      const out = path.join(os.tmpdir(), `banhbao-img-${process.pid}-${need.ref.replace(/[\\/]/g, '_')}.png`);
      w.proc.stdin.write(JSON.stringify({ prompt, seed, out, size: 1024 }) + '\n');
      const r = await w.lines.next();
      if (r.done) throw new Error('Worker ảnh local đã thoát đột ngột');
      const res = JSON.parse(r.value) as { ok: boolean; error?: string };
      if (!res.ok) throw new Error(`Sinh ảnh lỗi cho ${need.ref}: ${res.error}`);
      const data = fs.readFileSync(out);
      fs.rmSync(out, { force: true });
      return { data, source: 'FLUX.1-schnell (local, Apache-2.0)' };
    },
  },
  /** manual: chỉ in prompt để tạo ảnh bằng công cụ ngoài, đặt vào assets-src/images/<ref>.png. */
  manual: { async generate() { return null; } },
  /** placeholder: khối màu bo tròn + nhãn — CHỈ để chạy thử, phải thay bằng ảnh thật. */
  placeholder: {
    async generate(_p, _s, need) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048"><rect width="2048" height="2048" fill="#FFFFFF"/><rect x="128" y="128" width="1792" height="1792" rx="320" fill="${hue(need.label)}" stroke="#3A2E1F" stroke-width="24"/><text x="1024" y="1130" font-size="320" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle" fill="#3A2E1F">${esc(need.label)}</text></svg>`;
      return { data: await sharp(Buffer.from(svg)).png().toBuffer(), source: 'placeholder', placeholder: true };
    },
  },
};
