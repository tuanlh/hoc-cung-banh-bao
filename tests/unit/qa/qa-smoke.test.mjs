// Smoke khởi động: bắt lỗi cú pháp/import/identifier chưa khai báo ở tools/qa (vd. thiếu import keepAwakeEnabled).
// Chạy thật từng CLI ở chế độ không cần thiết bị (help/dry-run) rồi kiểm exit code và thông điệp lỗi nạp module.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const QA = path.join(ROOT, 'tools', 'qa');
const BAD = /is not defined|does not provide an export|Cannot find (module|package)|SyntaxError|ERR_MODULE_NOT_FOUND|ReferenceError/;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(mjs|cjs)$/.test(e.name) ? [p] : [];
  });
}
const run = (args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
const noLoadError = (r) => assert.doesNotMatch(`${r.stdout}\n${r.stderr}`, BAD);

test('node --check cho mọi tools/qa/**/*.mjs|cjs', () => {
  const files = walk(QA);
  assert.ok(files.length > 20);
  for (const f of files) {
    const r = run(['--check', f]);
    assert.equal(r.status, 0, `${path.relative(ROOT, f)}: ${r.stderr}`);
  }
});

test('snap.mjs --help: exit 0, không lỗi nạp module', () => {
  const r = run([path.join(QA, 'snap.mjs'), '--help']);
  assert.equal(r.status, 0, r.stderr);
  noLoadError(r);
});

test('parallel.mjs --dry-run: exit 0, không lỗi nạp module', () => {
  const r = run([path.join(QA, 'parallel.mjs'), '--dry-run', '--devices', 'emulator-5556', '--wave', 'smoke-dry', '--tag', 'smoke']);
  assert.equal(r.status, 0, r.stderr);
  noLoadError(r);
});

test('parallel.mjs --help: exit 0, có mô tả --resume/--rerun', () => {
  const r = run([path.join(QA, 'parallel.mjs'), '--help']);
  assert.equal(r.status, 0, r.stderr);
  noLoadError(r);
  assert.match(r.stdout, /--resume/);
  assert.match(r.stdout, /--rerun-pass-older-than-build/);
});

test('parallel.mjs --wave X --resume --dry-run: wave không tồn tại -> exit 2 báo rõ; wave có sẵn -> exit 0', () => {
  const out = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TEMP || process.env.TMPDIR || '/tmp'), 'qa-smoke-resume-'));
  const r = run([path.join(QA, 'parallel.mjs'), '--wave', 'khong-co-wave', '--resume', '--dry-run', '--out', out]);
  assert.equal(r.status, 2, `${r.stdout}\n${r.stderr}`);
  assert.match(r.stderr, /chưa tồn tại/);
  noLoadError(r);
  fs.mkdirSync(path.join(out, 'smoke-wave'), { recursive: true });
  fs.writeFileSync(path.join(out, 'smoke-wave', 'run-args.json'), JSON.stringify({ devices: ['emulator-5556'], tag: 'smoke', ids: [] }));
  const r2 = run([path.join(QA, 'parallel.mjs'), '--wave', 'smoke-wave', '--resume', '--dry-run', '--out', out]);
  assert.equal(r2.status, 0, `${r2.stdout}\n${r2.stderr}`);
  noLoadError(r2);
  assert.match(r2.stdout, /RESUME: giữ 0 PASS, chạy lại \d+ \(chưa chạy \d+, lỗi 0\)/);
});

test('build.mjs --dry-run: exit 0 cho cả 3 flavor', () => {
  for (const f of ['dev', 'e2e', 'release']) {
    const r = run([path.join(QA, 'build.mjs'), '--flavor', f, '--dry-run']);
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
    noLoadError(r);
  }
});

test('parallel.mjs --dry-run in cấu hình checkpoint (5 phút, 60%, stop); --no-checkpoint tắt; cờ sai exit 2', () => {
  const base = [path.join(QA, 'parallel.mjs'), '--dry-run', '--devices', 'emulator-5556', '--wave', 'smoke-dry', '--tag', 'smoke'];
  const r = run(base);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Checkpoint mỗi 5m00s: tiến độ >= 60%.*--on-miss=stop.*exit 6/);
  const off = run([...base, '--no-checkpoint']);
  assert.equal(off.status, 0, off.stderr);
  assert.match(off.stdout, /Checkpoint: TẮT/);
  const bad = run([...base, '--on-miss=xyz']);
  assert.equal(bad.status, 2);
  const warn = run([...base, '--checkpoint-min=2', '--on-miss=warn']);
  assert.match(warn.stdout, /Checkpoint mỗi 2m00s.*--on-miss=warn/);
});

test('build.mjs --dry-run in trần 7 phút (mặc định), exit 7 khi quá trần; --help nêu trần', () => {
  const r = run([path.join(QA, 'build.mjs'), '--flavor', 'e2e', '--dry-run']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /trần build: 7 phút.*exit 7/);
  const h = run([path.join(QA, 'build.mjs'), '--help']);
  assert.equal(h.status, 0, h.stderr);
  assert.match(h.stdout, /TRẦN BUILD: tối đa 7 phút/);
});

test('build.mjs --dry-run in bước xoá cache; --keep-cache bỏ qua', () => {
  const r = run([path.join(QA, 'build.mjs'), '--flavor', 'e2e', '--dry-run']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\[dry-run\] xoá .*generated[\\/]res/);
  assert.match(r.stdout, /xoá .*intermediates[\\/]assets/);
  const k = run([path.join(QA, 'build.mjs'), '--flavor', 'e2e', '--dry-run', '--keep-cache']);
  assert.equal(k.status, 0, k.stderr);
  assert.doesNotMatch(k.stdout, /xoá /);
});

test('status.mjs (thiếu tham số) in usage exit 2, không lỗi nạp module', () => {
  const r = run([path.join(QA, 'status.mjs')]);
  assert.equal(r.status, 2);
  noLoadError(r);
});
