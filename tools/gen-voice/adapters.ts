import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { spawn, type ChildProcessByStdio } from 'node:child_process';
import type { Readable, Writable } from 'node:stream';
import type { LetterSpec, VoiceConfig } from '../lib/content';

export interface SynthRequest { ref: string; lang: 'vi' | 'en'; text: string; cfg: VoiceConfig; rate?: number; parts?: (string | number)[]; letter?: LetterSpec }
export interface SynthResult { data: Buffer; ext: '.mp3' | '.wav' | '.m4a'; placeholder?: boolean }
export interface TtsAdapter { name: string; synthesize(req: SynthRequest): Promise<SynthResult> }

const escapeXml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

/** Azure Speech (REST). Cần AZURE_SPEECH_KEY + AZURE_SPEECH_REGION trong .env.tools. */
export const azureAdapter: TtsAdapter = {
  name: 'azure',
  async synthesize({ lang, text, cfg, rate, parts, letter }) {
    const key = process.env.AZURE_SPEECH_KEY, region = process.env.AZURE_SPEECH_REGION;
    if (!key || !region) throw new Error('Thiếu AZURE_SPEECH_KEY / AZURE_SPEECH_REGION');
    const v = lang === 'vi' ? cfg.vi : cfg.en;
    const xmlLang = lang === 'vi' ? 'vi-VN' : 'en-US';
    // parts: chuỗi xen số (ms lặng) → <break>. rate riêng của từng lời (nếu có) ưu tiên hơn rate mặc định của giọng.
    if (text.startsWith('letter:') && !letter?.ipa) throw new Error(`Azure: chữ cái ${text} thiếu "ipa" trong pronunciations.json`);
    // letter + ipa: tên chữ cái đọc riêng, ép phát âm bằng IPA (tránh đọc "A" như mạo từ) và nhấn mạnh.
    const body = letter?.ipa
      ? `<emphasis level="strong"><phoneme alphabet="ipa" ph="${letter.ipa}">${escapeXml(letter.letter)}</phoneme></emphasis>`
      : parts
        ? parts.map((p) => (typeof p === 'number' ? `<break time="${p}ms"/>` : escapeXml(p))).join(' ')
        : escapeXml(text);
    const ssml = `<speak version="1.0" xml:lang="${xmlLang}"><voice name="${v.voice}"><prosody rate="${rate ?? v.rate ?? 0}%">${body}</prosody></voice></speak>`;
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-48khz-192kbitrate-mono-mp3',
        'User-Agent': 'content-tools',
      },
      body: ssml,
    });
    if (!res.ok) throw new Error(`Azure TTS ${res.status}: ${await res.text()}`);
    return { data: Buffer.from(await res.arrayBuffer()), ext: '.mp3' };
  },
};

/** Giọng thu thật: đọc file từ assets-src/voice/<ref>.(m4a|mp3|wav). */
export const recordedAdapter: TtsAdapter = {
  name: 'recorded',
  async synthesize({ ref }) {
    for (const ext of ['.m4a', '.mp3', '.wav'] as const) {
      const p = path.resolve(__dirname, '..', '..', 'assets-src', 'voice', ref + ext);
      if (fs.existsSync(p)) return { data: fs.readFileSync(p), ext };
    }
    throw new Error(`Chưa có bản thu cho ${ref} (assets-src/voice/${ref}.m4a)`);
  },
};

/** Placeholder dev: WAV im lặng 0.6s để pipeline chạy khi chưa có TTS. KHÔNG dùng cho bản dùng thật. */
export const placeholderAdapter: TtsAdapter = {
  name: 'placeholder',
  async synthesize({ text }) {
    const rate = 22050, seconds = Math.min(3, 0.4 + text.length * 0.04);
    const n = Math.floor(rate * seconds), buf = Buffer.alloc(44 + n * 2);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8);
    buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
    buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32);
    buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
    return { data: buf, ext: '.wav', placeholder: true };
  },
};

/**
 * Chạy local: tiếng Việt bằng VieNeu-TTS v3 Turbo (48 kHz, GPU NVIDIA, `tools/tts-local`); tiếng Anh bằng Kokoro-82M (giọng Mỹ, `tools/tts-en`)
  * `voice` trong voice-config.json: vi = tên giọng VieNeu (vd "Mỹ Duyên"), en = mã giọng Kokoro (vd "af_heart").
 * Worker Python giữ mô hình trong VRAM, nạp 1 lần cho cả lượt sinh.
 */
interface LocalWorker { proc: ChildProcessByStdio<Writable, Readable, null>; rl: readline.Interface; lines: AsyncIterator<string> }
const workers: Partial<Record<'vi' | 'en', LocalWorker>> = {};

/** vi → tools/tts-local (VieNeu-TTS); en → tools/tts-en (Kokoro-82M, giọng Anh-Mỹ chuẩn). */
const WORKER_DIR = { vi: 'tts-local', en: 'tts-en' } as const;
const WORKER_FILE = { vi: 'worker.py', en: 'worker.py' } as const;

async function getWorker(lang: 'vi' | 'en'): Promise<LocalWorker> {
  const cached = workers[lang];
  if (cached) return cached;
  const dir = path.resolve(__dirname, '..', WORKER_DIR[lang]);
  const proc = spawn('uv', ['run', '--project', dir, 'python', path.join(dir, WORKER_FILE[lang])], {
    stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  });
  const rl = readline.createInterface({ input: proc.stdout });
  const lines = rl[Symbol.asyncIterator]();
  const first = await lines.next();
  if (first.done || !JSON.parse(first.value).ready) throw new Error(`Worker TTS local (${lang}) không khởi động được (xem tools/${WORKER_DIR[lang]})`);
  proc.on('exit', () => { delete workers[lang]; });
  const w = { proc, rl, lines };
  workers[lang] = w;
  return w;
}

export function closeLocalWorker() {
  for (const lang of ['vi', 'en'] as const) { workers[lang]?.proc.stdin.end(); delete workers[lang]; }
}

export const localAdapter: TtsAdapter = {
  name: 'local',
  async synthesize({ ref, text, lang, cfg, rate, parts, letter }) {
    const w = await getWorker(lang);
    const v = lang === 'vi' ? cfg.vi : cfg.en;
    const out = path.join(os.tmpdir(), `banhbao-tts-${process.pid}-${ref.replace(/[\\/]/g, '_')}.wav`);
    // rate (%) âm = đọc chậm hơn; Kokoro dùng hệ số tốc độ (1 + rate/100), mặc định 0.9 cho bé.
    const speed = lang === 'en' ? 1 + (rate ?? v.rate ?? -10) / 100 : undefined;
    w.proc.stdin.write(JSON.stringify({ text, voice: v.voice, out, ...(parts ? { parts } : {}), ...(letter ? { letter } : {}), ...(speed ? { speed } : {}) }) + '\n');
    const r = await w.lines.next();
    if (r.done) throw new Error('Worker TTS local đã thoát đột ngột');
    const res = JSON.parse(r.value) as { ok: boolean; error?: string };
    if (!res.ok) throw new Error(`TTS local lỗi cho ${ref}: ${res.error}`);
    const data = fs.readFileSync(out);
    fs.rmSync(out, { force: true });
    return { data, ext: '.wav' };
  },
};

export const adapters: Record<string, TtsAdapter> = {
  azure: azureAdapter, local: localAdapter, recorded: recordedAdapter, placeholder: placeholderAdapter,
};
