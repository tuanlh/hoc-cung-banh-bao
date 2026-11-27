import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { ASSETS, ROOT } from './content';

/** Hậu xử lý giọng (vi/en): cắt im lặng đầu/đuôi (giữ đệm), loudnorm 2-pass, AAC 44,1 kHz 160k → .m4a cùng tên.
 *  Idempotent: manifest content/voice/.postprocess-cache.json lưu sha1 file đã hậu xử lý; file khớp thì bỏ qua
 *  (tránh re-encode AAC nhiều lần). Nguồn wav/mp3 (mới từ gen-voice) luôn được xử lý, đi thẳng tới m4a (1 lần encode). */
export const POSTPROCESS_VERSION = 'v1-trim-50dB-pad150-ln2-aac160';
const MANIFEST = path.join(ROOT, 'content/voice/.postprocess-cache.json');
const PAD_MS = 150;
const TRIM_DB = -50;
const RATE = 44100;
const LN = { I: -16, TP: -1.5, LRA: 11 };

type Manifest = { version: string; files: Record<string, string> };

const sha1 = (f: string) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
const walk = (d: string): string[] =>
  fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [];

function loadManifest(): Manifest {
  try {
    const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) as Manifest;
    if (m.version === POSTPROCESS_VERSION && m.files) return m;
  } catch { /* chưa có / hỏng => làm lại */ }
  return { version: POSTPROCESS_VERSION, files: {} };
}

function saveManifest(m: Manifest) {
  const files = Object.fromEntries(Object.entries(m.files).sort(([a], [b]) => (a < b ? -1 : 1)));
  fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
  fs.writeFileSync(MANIFEST, JSON.stringify({ version: m.version, files }, null, 2) + '\n');
}

/** Cắt im lặng đầu (silenceremove), đảo ngược cắt đuôi, rồi thêm đệm PAD_MS hai đầu. */
const TRIM = [
  `silenceremove=start_periods=1:start_threshold=${TRIM_DB}dB`,
  'areverse',
  `silenceremove=start_periods=1:start_threshold=${TRIM_DB}dB`,
  'areverse',
  `adelay=${PAD_MS}:all=1`,
  `apad=pad_dur=${PAD_MS / 1000}`,
].join(',');

const num = (s: string | undefined) => (s != null && /^-?[\d.]+$/.test(s) ? s : null);

/** Trả null nếu thành công, hoặc thông báo lỗi. Ghi tmp rồi rename. */
function process1(src: string, out: string): string | null {
  const m1 = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', src, '-af', `${TRIM},loudnorm=I=${LN.I}:TP=${LN.TP}:LRA=${LN.LRA}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
  const j = m1.stderr?.match(/\{[^{}]*"input_i"[^{}]*\}/)?.[0];
  if (m1.status !== 0 || !j) return 'đo loudnorm lỗi';
  const s = JSON.parse(j) as Record<string, string>;
  const [mi, mtp, mlra, mth, off] = [s.input_i, s.input_tp, s.input_lra, s.input_thresh, s.target_offset].map(num);
  if ([mi, mtp, mlra, mth, off].some((v) => v == null)) return 'clip im lặng/không đo được';
  const ln = `loudnorm=I=${LN.I}:TP=${LN.TP}:LRA=${LN.LRA}:measured_I=${mi}:measured_TP=${mtp}:measured_LRA=${mlra}:measured_thresh=${mth}:offset=${off}:linear=true`;
  const tmp = out.replace(/\.m4a$/i, '.pp-tmp.m4a');
  const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', src, '-af', `${TRIM},${ln},aresample=${RATE}`, '-ar', String(RATE), '-c:a', 'aac', '-b:a', '160k', tmp]);
  if (r.status !== 0) { fs.rmSync(tmp, { force: true }); return 'encode lỗi'; }
  fs.renameSync(tmp, out);
  return null;
}

/** Xử lý toàn bộ giọng vi/en. Trả {done, skipped, failed}. */
export function postprocessVoice() {
  const res = { done: 0, skipped: 0, failed: [] as string[] };
  const man = loadManifest();
  const rel = (f: string) => path.relative(path.join(ASSETS, 'audio'), f).replace(/\\/g, '/');
  const files = ['vi', 'en'].flatMap((l) => walk(path.join(ASSETS, 'audio', l))).filter((f) => /\.(m4a|mp3|wav)$/i.test(f));
  for (const f of files) {
    const isM4a = /\.m4a$/i.test(f);
    const out = f.replace(/\.\w+$/, '.m4a');
    const key = rel(out);
    if (isM4a && man.files[key] === sha1(f)) { res.skipped++; continue; }
    const err = process1(f, out);
    if (err) { res.failed.push(`${key}: ${err}`); console.error(`voice-postprocess lỗi (giữ file gốc): ${key}: ${err}`); continue; }
    if (!isM4a) fs.rmSync(f);
    man.files[key] = sha1(out);
    res.done++;
  }
  saveManifest(man);
  return res;
}
