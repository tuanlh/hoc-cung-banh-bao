// T149/T260: bản phát hành thường KHÔNG chứa mã QA; manifest chỉ thêm CAMERA (không INTERNET/RECORD_AUDIO).
// Dùng: node tools/qa/leak-check.mjs [--keep] [--skip-export]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkReleaseManifest } from './lib/manifest-check.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FORBIDDEN = ['__QA_HARNESS__', 'banhbao://qa', 'QA_EVT'];
const keep = process.argv.includes('--keep');
const skipExport = process.argv.includes('--skip-export');
const failures = [];
const notes = [];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// 1) Bundle release thường (không EXPO_PUBLIC_E2E; expo export mặc định là production => __DEV__ false).
function checkBundle() {
  if (skipExport) {
    notes.push('Bỏ qua export bundle (--skip-export).');
    return;
  }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-leak-'));
  const env = { ...process.env };
  delete env.EXPO_PUBLIC_E2E;
  delete env.NODE_ENV;
  console.log(`Export bundle release -> ${out} (có thể mất vài phút)...`);
  const r = spawnSync('npx', ['expo', 'export', '--platform', 'android', '--output-dir', out], {
    cwd: ROOT, env, shell: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 30 * 60_000, killSignal: 'SIGKILL',
  });
  if (r.status !== 0) {
    failures.push(`expo export lỗi (exit ${r.status}): ${(r.stderr || r.stdout).split(/\r?\n/).slice(-8).join(' | ')}`);
    return;
  }
  const files = walk(out).filter((f) => /\.(js|hbc|bundle|map)$/i.test(f) && !f.endsWith('.map'));
  if (files.length === 0) {
    failures.push('Không tìm thấy file bundle (.js/.hbc) trong thư mục export.');
    return;
  }
  for (const f of files) {
    const buf = fs.readFileSync(f);
    const utf16 = (s) => Buffer.from(s, 'utf16le');
    for (const needle of FORBIDDEN) {
      if (buf.includes(needle) || buf.includes(utf16(needle))) {
        failures.push(`Bundle ${path.relative(out, f)} chứa "${needle}"`);
      }
    }
    notes.push(`Đã quét ${path.relative(out, f)} (${(buf.length / 1024 / 1024).toFixed(1)} MB)`);
  }
  if (!keep) fs.rmSync(out, { recursive: true, force: true });
}

// 2) Quyền INTERNET.
function checkManifest() {
  const cfg = fs.readFileSync(path.join(ROOT, 'app.config.ts'), 'utf8');
  const plugin = fs.readFileSync(path.join(ROOT, 'plugins', 'withNoInternet.js'), 'utf8');
  if (!/withNoInternet/.test(cfg)) failures.push('app.config.ts không dùng plugin withNoInternet');
  if (!/android\.permission\.INTERNET/.test(plugin) || !/remove/.test(plugin)) {
    failures.push('plugins/withNoInternet.js không gỡ android.permission.INTERNET');
  }
  const src = path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  if (fs.existsSync(src) && /android\.permission\.INTERNET/.test(fs.readFileSync(src, 'utf8'))) {
    notes.push('AndroidManifest nguồn (bản prebuild dev) có INTERNET: chấp nhận, plugin withNoInternet gỡ ở bản release (APP_VARIANT=release).');
  }
  // Manifest đã merge của build release (nếu đã build): bắt buộc không có INTERNET.
  for (const base of [path.join(ROOT, 'android', 'app', 'build'), 'C:\\bb\\android\\app\\build']) {
    const dir = path.join(base, 'intermediates');
    if (!fs.existsSync(dir)) continue;
    const merged = walk(dir).filter((f) => /AndroidManifest\.xml$/.test(f) && /merged_manifest/i.test(f) && /release/i.test(f));
    for (const m of merged) {
      const { ok, problems } = checkReleaseManifest(fs.readFileSync(m, 'utf8'));
      if (!ok) problems.forEach((p) => failures.push(`${p} — ${m}`));
      else notes.push(`Manifest release đã merge OK (CAMERA, không RECORD_AUDIO/INTERNET, feature required=false): ${m}`);
    }
  }
}

checkBundle();
checkManifest();
notes.forEach((n) => console.log('  - ' + n));
if (failures.length) {
  console.error('LEAK-CHECK FAIL:\n' + failures.map((f) => '  x ' + f).join('\n'));
  process.exit(1);
}
console.log('LEAK-CHECK OK');
