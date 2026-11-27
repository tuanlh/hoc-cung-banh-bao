import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { ASSETS, ROOT } from '../lib/content';
import { postprocessVoice } from '../lib/voice-postprocess';

const SRC = path.join(ROOT, 'assets-src');
const walk = (d: string): string[] =>
  fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [];
const hasFfmpeg = () => spawnSync('ffmpeg', ['-version']).status === 0;
const findPython = () => {
  const candidates = [
    path.join(ROOT, 'tools/tts-local/.venv/Scripts/python.exe'),
    path.join(ROOT, 'tools/tts-local/.venv/bin/python'),
  ];
  return candidates.find((p) => fs.existsSync(p));
};

function runTransparent(py: string, args: string[]): boolean {
  const r = spawnSync(py, [path.join(ROOT, 'tools/tts-local/transparent.py'), ...args], { stdio: 'inherit' });
  if (r.status !== 0) console.error('transparent.py lỗi:', args.join(' '));
  return r.status === 0;
}

/** assets-src/images/** → assets/images/**.webp; đồng thời dọn WebP thiếu nguồn PNG và poster dọc. */
async function images() {
  let n = 0;
  const srcImages = path.join(SRC, 'images');
  const dstImages = path.join(ASSETS, 'images');
  const stale = (f: string) => {
    const out = path.join(dstImages, path.relative(srcImages, f).replace(/\.\w+$/, '.webp'));
    return { out, stale: !fs.existsSync(out) || fs.statSync(out).mtimeMs <= fs.statSync(f).mtimeMs };
  };
  const all = walk(srcImages).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
  const pngs = all.filter((f) => /\.png$/i.test(f) && stale(f).stale);
  const py = findPython();

  if (pngs.length) {
    if (!py) console.warn(`⚠ Thiếu Python venv: bỏ qua ${pngs.length} ảnh PNG (không nén thẳng để tránh ra ảnh nền đục).`);
    else if (runTransparent(py, ['--src', srcImages, '--dst', dstImages, '--stale'])) n += pngs.length;
  }
  for (const f of all.filter((f) => !/\.png$/i.test(f))) {
    const { out, stale: st } = stale(f);
    if (!st) continue;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await sharp(f).resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).webp({ quality: 90, alphaQuality: 95, effort: 6 }).toFile(out);
    n++;
  }

  // Tối ưu các WebP trong assets/images thiếu PNG gốc (giữ alpha, khử halo/rác RGB).
  if (py && fs.existsSync(dstImages) && runTransparent(py, ['--reoptimize-rgba', dstImages, '--skip-src', srcImages, '--size', '1024'])) n++;

  // Tối ưu poster teacher-call (giữ khung dọc 9:16 RGB, chỉ ghi đè khi giảm > 5% để idempotent).
  const postersDir = path.join(ASSETS, 'video', 'teacher-call', 'posters');
  for (const f of walk(postersDir).filter((x) => /\.webp$/i.test(x))) {
    const input = fs.readFileSync(f);
    const buf = await sharp(input).webp({ quality: 82, effort: 6 }).toBuffer();
    if (buf.length < input.length * 0.95) {
      fs.writeFileSync(f, buf);
      n++;
    }
  }
  return n;
}

/** Tốc độ lấy mẫu chuẩn: loudnorm không có -ar sẽ ra 96 kHz, mỗi track tốn buffer gấp ~2 lần. */
const AUDIO_RATE = 44100;
const sampleRate = (f: string) =>
  Number(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', f]).stdout?.toString().trim());

/** m4a đã có (nguồn wav/mp3 không còn) mà sample rate > 44,1 kHz: hạ về 44,1 kHz tại chỗ (không chuẩn hoá lại loudness). */
function resampleExisting() {
  let n = 0;
  for (const f of walk(path.join(ASSETS, 'audio')).filter((x) => /\.m4a$/i.test(x))) {
    const sr = sampleRate(f);
    if (!(sr > AUDIO_RATE)) continue;
    const tmp = f.replace(/\.m4a$/i, '.tmp.m4a');
    const r = spawnSync('ffmpeg', ['-y', '-i', f, '-ar', String(AUDIO_RATE), '-c:a', 'aac', '-b:a', '160k', tmp]);
    if (r.status === 0) { fs.renameSync(tmp, f); n++; } else { fs.rmSync(tmp, { force: true }); console.error('ffmpeg lỗi:', f); }
  }
  return n;
}

/** assets-src/{audio,voice}/** và assets/audio/*.{mp3,wav} → m4a AAC ≥128kbps, −16 LUFS. Cần ffmpeg. */
function audio() {
  const isVoice = (f: string) => /^(vi|en)$/.test(path.relative(path.join(ASSETS, 'audio'), f).split(path.sep)[0]);
  const files = walk(path.join(ASSETS, 'audio')).filter((f) => /\.(wav|mp3)$/i.test(f) && !isVoice(f));
  if (!hasFfmpeg()) { console.warn('⚠ Không có ffmpeg: bỏ qua chuẩn hoá audio (giữ nguyên file gốc).'); return 0; }
  let n = 0;
  for (const f of files) {
    const out = f.replace(/\.\w+$/, '.m4a');
    let r = spawnSync('ffmpeg', ['-y', '-i', f, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', String(AUDIO_RATE), '-c:a', 'aac', '-b:a', '160k', out]);
    // File im lặng (placeholder) không chuẩn hoá được: chuyển mã thường.
    if (r.status !== 0) r = spawnSync('ffmpeg', ['-y', '-i', f, '-ar', String(AUDIO_RATE), '-c:a', 'aac', '-b:a', '160k', out]);
    if (r.status === 0) { fs.rmSync(f); n++; } else console.error('ffmpeg lỗi:', f);
  }
  const v = postprocessVoice(); // giọng vi/en: cắt im lặng + loudnorm 2-pass (có cache)
  console.log(`voice-postprocess: xử lý ${v.done}, bỏ qua (cache) ${v.skipped}, lỗi ${v.failed.length}`);
  return n + v.done + resampleExisting();
}

/** assets-src/video/*.{mov,mp4,mkv} → assets/video/*.mp4 H.264 1080p. */
function video() {
  const files = walk(path.join(SRC, 'video')).filter((f) => /\.(mov|mp4|mkv)$/i.test(f));
  if (!files.length) return 0;
  if (!hasFfmpeg()) { console.warn('⚠ Không có ffmpeg: bỏ qua video.'); return 0; }
  for (const f of files) {
    const out = path.join(ASSETS, 'video', path.relative(path.join(SRC, 'video'), f).replace(/\.\w+$/, '.mp4'));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    spawnSync('ffmpeg', ['-y', '-i', f, '-vf', 'scale=-2:1080', '-c:v', 'libx264', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', out]);
  }
  return files.length;
}

images().then((i) => console.log(`content:optimize OK — ảnh ${i}, audio ${audio()}, video ${video()}`));
