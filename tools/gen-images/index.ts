import fs from 'node:fs';
import path from 'node:path';
import { ASSETS, ROOT, collectImageNeeds, loadContent } from '../lib/content';
import overrides from './prompt-overrides.json';
import { adapters, buildPrompt, closeLocalImageWorker, STYLE_GUIDE } from './adapters';

/**
 * Sinh ảnh còn thiếu vào assets-src/images (rồi `content:optimize` chuyển sang WebP). Ghi CREDITS.json.
 * IMAGE_PROVIDER: manual (mặc định, chỉ in prompt) | local (FLUX.1-schnell trên GPU) | placeholder (ảnh tạm để chạy thử pipeline).
 */
async function main() {
  const provider = process.env.IMAGE_PROVIDER ?? 'manual';
  const adapter = adapters[provider];
  if (!adapter) throw new Error(`IMAGE_PROVIDER không hỗ trợ: ${provider}`);
  const c = loadContent();
  const credits = path.join(ASSETS, 'CREDITS.json');
  const log: Record<string, unknown> = fs.existsSync(credits) ? JSON.parse(fs.readFileSync(credits, 'utf8')) : {};
  let made = 0;
  for (const need of collectImageNeeds(c)) {
    const have = ['.webp', '.png', '.jpg'].some(
      (e) => fs.existsSync(path.join(ASSETS, 'images', need.ref + e)) || fs.existsSync(path.join(ROOT, 'assets-src', 'images', need.ref + e)),
    );
    if (have) continue;
    const ov = (overrides as Record<string, { prompt: string; seed?: number; raw?: boolean }>)[need.ref];
    const prompt = ov ? (ov.raw ? ov.prompt : buildPrompt({ ...need, prompt: ov.prompt })) : buildPrompt(need);
    const seed = ov?.seed ?? STYLE_GUIDE[need.style].seed;
    const out = path.join(ROOT, 'assets-src', 'images', need.ref + '.png');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const r = await adapter.generate(prompt, seed, need);
    if (!r) { console.log(`• cần ảnh: ${need.ref} (${need.style})\n  prompt: ${prompt}`); continue; }
    fs.writeFileSync(out, r.data);
    log[need.ref] = { source: r.source, style: need.style, prompt, placeholder: r.placeholder ?? false, date: new Date().toISOString().slice(0, 10) };
    made++;
  }
  closeLocalImageWorker();
  fs.mkdirSync(ASSETS, { recursive: true });
  fs.writeFileSync(credits, JSON.stringify(log, null, 2));
  console.log(`content:images — tạo ${made}`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
