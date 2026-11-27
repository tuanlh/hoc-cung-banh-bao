// Test chạy tiếp wave (--resume): kế hoạch, giữ PASS, vân tay bản app, --rerun, từ chối khi lượt cũ còn sống, gộp báo cáo, đánh số checkpoint.
// Chỉ dùng dữ liệu giả trong thư mục tạm; không đụng adb/emulator. Chạy: npm run qa:unit
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  planResume, loadPrior, stampResult, archiveEvidence, waveLiveness, computeFingerprint, compareFingerprints, applyResumeArgs, buildResumeCommand, buildResumeMeta,
  fingerprintOfResult, nextRunIndex, cumulativeWallMs, loadRuns, saveRuns, knownSourceDirs, parsePackageDump, RUN_ARGS_FILE,
} from '../../../tools/qa/lib/resume.mjs';
import { createProgress } from '../../../tools/qa/lib/progress.mjs';
import { createCheckpointMonitor, nextCheckpointNumber } from '../../../tools/qa/lib/checkpoint.mjs';
import { writeMergedReport, mergeWaveDirs } from '../../../tools/qa/report.mjs';
import { parseParallelArgs } from '../../../tools/qa/parallel.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'qa-resume-'));
const T0 = Date.parse('2026-11-19T01:00:00Z');
const iso = (ms) => new Date(ms).toISOString();

/** Ghi results/<id>.json giả (mtime lùi về quá khứ để phân biệt với kết quả mới của lượt resume). */
function putResult(dir, id, status, { at = T0, fp = null, run = null, device = 'emulator-5556' } = {}) {
  const f = path.join(dir, 'results', `${id}.json`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const r = { id, status, flowOk: status !== 'fail', device, timing: { startedAt: iso(at), totalMs: 60_000 }, attempts: [{ attempt: 1, status }], checks: [], snapshots: [],
    ...(run ? { runIndex: run, runFingerprint: fp } : {}) };
  fs.writeFileSync(f, JSON.stringify(r, null, 2));
  const past = new Date(T0 - 3_600_000);
  fs.utimesSync(f, past, past);
  return f;
}
const ids = (n, p = 's') => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);
const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');

/** Wave giả: 12 kịch bản; s1..s9 PASS, s10 FAIL, s11-s12 chưa chạy. Kết quả nằm ở 2 thư mục shard + thư mục gộp. */
function fakeWave({ fp = 'fp-old' } = {}) {
  const out = mk();
  const base = path.join(out, 'W');
  const A = path.join(out, 'W-emulator-5556');
  const B = path.join(out, 'W-emulator-5558');
  const files = {};
  ids(9).forEach((id, i) => { files[id] = putResult(i % 2 ? B : A, id, 'pass', { at: T0 + i * 1000, fp, run: 1, device: i % 2 ? 'emulator-5558' : 'emulator-5556' }); });
  files.s10 = putResult(A, 's10', 'fail', { at: T0 + 9000, fp, run: 1 });
  // bản gộp của lượt 1 (giống writeMergedReport)
  for (const [id, f] of Object.entries(files)) { const g = path.join(base, 'results', `${id}.json`); fs.mkdirSync(path.dirname(g), { recursive: true }); fs.copyFileSync(f, g); }
  const ledger = { runs: [{ n: 1, startedAt: iso(T0), wallMs: 600_000, fingerprint: { id: fp, source: 'bundleMd5', catalog: 'abc1234' }, devices: ['emulator-5556', 'emulator-5558'], plannedIds: ids(12), ranIds: [...ids(10)], keptIds: [], rerunIds: [], notRun: ['s11', 's12'] }], video: {} };
  saveRuns(base, ledger);
  return { out, base, A, B, files, ledger, list: ids(12).map((id) => ({ id })) };
}

test('9 PASS + 1 FAIL + 2 chưa chạy -> resume chỉ chạy FAIL + 2 chưa chạy', () => {
  const w = fakeWave();
  const prior = loadPrior([w.A, w.B], w.base);
  const rp = planResume({ list: w.list, prior: prior.byId, infraIds: prior.infraIds, ledger: w.ledger, currentFpId: 'fp-old' });
  assert.deepEqual(rp.keep, ids(9));
  assert.deepEqual(rp.toRun, ['s10', 's11', 's12']);
  assert.deepEqual(rp.notYet, ['s11', 's12']);
  assert.deepEqual(rp.failed, ['s10']);
  assert.equal(rp.line, 'RESUME: giữ 9 PASS, chạy lại 3 (chưa chạy 2, lỗi 1)');
});

test('PASS cũ không bị đụng: không xoá/ghi đè/đóng dấu lại; chỉ FAIL được cất bằng chứng', () => {
  const w = fakeWave();
  const before = Object.fromEntries(Object.entries(w.files).map(([id, f]) => [id, md5(f)]));
  const mtimes = Object.fromEntries(Object.entries(w.files).map(([id, f]) => [id, fs.statSync(f).mtimeMs]));
  for (const d of [w.A, w.B]) for (const id of ids(10)) fs.mkdirSync(path.join(d, 'runs', id), { recursive: true });
  const rp = planResume({ list: w.list, prior: loadPrior([w.A, w.B], w.base).byId, ledger: w.ledger, currentFpId: 'fp-old' });
  const moved = archiveEvidence([w.A, w.B], rp.toRun, 'run1');
  assert.ok(moved.every((m) => /s10\.run1$/.test(m)), moved.join(','));
  assert.ok(fs.existsSync(path.join(w.A, 'runs', 's1')), 'bằng chứng PASS còn nguyên');
  // lượt 2 chỉ đóng dấu kết quả MỚI (mtime >= t0): PASS cũ mtime ở quá khứ nên không được động tới
  for (const id of ids(12)) for (const d of [w.A, w.B]) stampResult(d, id, { runIndex: 2, fingerprintId: 'fp-new', sinceMs: T0 });
  for (const [id, f] of Object.entries(w.files)) {
    assert.equal(md5(f), before[id], `${id} bị ghi đè`);
    assert.equal(fs.statSync(f).mtimeMs, mtimes[id]);
  }
});

test('fingerprint khác: cảnh báo (appChanged) nhưng vẫn GIỮ PASS, report đánh dấu PASS ở bản app cũ', () => {
  const w = fakeWave({ fp: 'fp-old' });
  const prior = loadPrior([w.A, w.B], w.base);
  const rp = planResume({ list: w.list, prior: prior.byId, ledger: w.ledger, currentFpId: 'fp-new' });
  assert.equal(rp.keep.length, 9, 'mặc định vẫn giữ PASS');
  assert.equal(rp.staleKept.length, 9);
  assert.deepEqual(rp.toRun, ['s10', 's11', 's12']);
  const cmp = compareFingerprints(w.ledger.runs[0].fingerprint, { id: 'fp-new', catalog: 'abc1234' });
  assert.equal(cmp.appChanged, true);
  assert.equal(cmp.catalogChanged, false);
  assert.equal(compareFingerprints({ id: null }, { id: 'x' }).appChanged, false, 'không xác định -> không báo đổi');
  const meta = buildResumeMeta({ ledger: w.ledger, fingerprint: { id: 'fp-new', source: 'bundleMd5', catalog: 'abc1234' }, results: [...prior.byId.values()] });
  assert.equal(Object.keys(meta.staleById).length, 9);
  writeMergedReport([w.A, w.B], w.base, { wave: 'W', useBase: true, resume: meta });
  const md = fs.readFileSync(path.join(w.base, 'report.md'), 'utf8');
  assert.match(md, /PASS ở bản app cũ \(fingerprint fp-old/);
  assert.match(md, /## Các lượt chạy \(resume\)/);
});

test('--rerun <id> và --rerun-pass-older-than-build chạy lại có chủ ý; không tự chạy lại hàng loạt', () => {
  const w = fakeWave({ fp: 'fp-old' });
  const prior = loadPrior([w.A, w.B], w.base);
  const base = { list: w.list, prior: prior.byId, ledger: w.ledger };
  const r1 = planResume({ ...base, currentFpId: 'fp-new', rerun: ['s2', 's3'] });
  assert.deepEqual(r1.rerun, ['s2', 's3']);
  assert.deepEqual(r1.toRun, ['s2', 's3', 's10', 's11', 's12']);
  assert.equal(r1.keep.length, 7);
  const r2 = planResume({ ...base, currentFpId: 'fp-new', rerunOlder: true });
  assert.equal(r2.rerun.length, 9, 'mọi PASS ở bản cũ được chạy lại khi có cờ');
  const r3 = planResume({ ...base, currentFpId: 'fp-old', rerunOlder: true });
  assert.equal(r3.rerun.length, 0, 'cùng bản app thì không chạy lại');
  const r4 = planResume({ ...base, currentFpId: null, rerunOlder: true });
  assert.equal(r4.rerun.length, 0, 'không xác định bản app thì không tự chạy lại');
});

test('PASS không có dấu vân tay (wave cũ) coi là hợp lệ và không bị rerun-older', () => {
  const w = fakeWave();
  const f = path.join(w.A, 'results', 's1.json');
  const r = JSON.parse(fs.readFileSync(f, 'utf8')); delete r.runIndex; delete r.runFingerprint; fs.writeFileSync(f, JSON.stringify(r));
  const prior = loadPrior([w.A, w.B], w.base);
  // thư mục gộp vẫn còn bản có dấu: xoá để chỉ còn bản không dấu và sổ cái trống
  fs.rmSync(path.join(w.base, 'results', 's1.json'));
  const rp = planResume({ list: w.list, prior: loadPrior([w.A, w.B], w.base).byId, ledger: { runs: [], video: {} }, currentFpId: 'fp-new', rerunOlder: true });
  assert.ok(rp.keep.includes('s1'));
  assert.ok(rp.unknownFp.includes('s1'));
  assert.ok(prior.byId.size >= 10);
});

test('kịch bản --rerun bị kill giữa chừng được mang sang lượt sau (không bị coi là PASS hợp lệ)', () => {
  const w = fakeWave();
  w.ledger.runs.push({ n: 2, startedAt: iso(T0 + 1e6), fingerprint: { id: 'fp-old' }, devices: ['emulator-5556'], rerunIds: ['s2', 's3'], plannedIds: ['s2', 's3'], ranIds: ['s2'], notRun: ['s3'] });
  const prior = loadPrior([w.A, w.B], w.base);
  // s2 đã chạy xong ở lượt 2 (đóng dấu runIndex 2), s3 bị kill (vẫn dấu lượt 1)
  stampResult(w.B, 's2', { runIndex: 2, fingerprintId: 'fp-old', sinceMs: 0 });
  const prior2 = loadPrior([w.A, w.B], w.base);
  const rp = planResume({ list: w.list, prior: prior2.byId, ledger: w.ledger, currentFpId: 'fp-old' });
  assert.ok(rp.toRun.includes('s3') && rp.rerun.includes('s3'), 'đã mang sang');
  assert.ok(!rp.toRun.includes('s2'), 's2 đã chạy xong ở lượt 2');
  assert.ok(prior.byId.has('s3'));
});

test('từ chối resume khi lượt cũ còn sống (pid + heartbeat); chết/đã kết thúc/cũ thì cho phép', () => {
  const dir = mk();
  const now = Date.parse('2026-11-19T02:00:00Z');
  const put = (o) => fs.writeFileSync(path.join(dir, 'progress.json'), JSON.stringify({ wave: 'W', finished: false, updatedAt: iso(now - 10_000), ...o }));
  assert.equal(waveLiveness(dir, { now }).alive, false, 'chưa có progress');
  put({ pid: 4242 });
  assert.equal(waveLiveness(dir, { now, pidAlive: () => true }).alive, true);
  assert.match(waveLiveness(dir, { now, pidAlive: () => true }).reason, /pid 4242 còn sống/);
  assert.equal(waveLiveness(dir, { now, pidAlive: () => false }).alive, false, 'pid đã chết');
  put({ pid: 4242, finished: true });
  assert.equal(waveLiveness(dir, { now, pidAlive: () => true }).alive, false, 'đã kết thúc');
  put({ pid: 4242, updatedAt: iso(now - 30 * 60_000) });
  assert.equal(waveLiveness(dir, { now, pidAlive: () => true }).alive, false, 'progress quá cũ (pid tái sử dụng)');
  put({});
  assert.equal(waveLiveness(dir, { now }).alive, true, 'không pid, cập nhật 10s trước');
  put({ updatedAt: iso(now - 5 * 60_000) });
  assert.equal(waveLiveness(dir, { now }).alive, false);
});

test('CLI: --resume từ chối (exit 2) khi progress.json còn sống; wave không tồn tại -> exit 2 rõ ràng', () => {
  const out = mk();
  fs.mkdirSync(path.join(out, 'W'), { recursive: true });
  fs.writeFileSync(path.join(out, 'W', 'progress.json'), JSON.stringify({ wave: 'W', finished: false, pid: process.pid, updatedAt: new Date().toISOString() }));
  const r = spawnSync(process.execPath, ['tools/qa/parallel.mjs', '--resume', '--dry-run', '--devices', 'emulator-5556', '--wave', 'W', '--tag', 'smoke', '--out', out], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /TỪ CHỐI: wave "W" đang có lượt chạy khác/);
  const r2 = spawnSync(process.execPath, ['tools/qa/parallel.mjs', '--resume', '--dry-run', '--wave', 'khong-co', '--out', out], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
  assert.equal(r2.status, 2);
  assert.match(r2.stderr, /wave "khong-co" chưa tồn tại/);
});

test('CLI: --resume --dry-run dùng run-args.json, in RESUME: giữ N PASS, chạy lại M; không ghi đè kết quả', async () => {
  const { loadCatalog } = await import('../../../tools/qa/lib/catalog.mjs');
  const { selectScenarios } = await import('../../../tools/qa/snap.mjs');
  const smoke = selectScenarios(loadCatalog(), { ids: [], tag: 'smoke', only: null }).map((s) => s.id);
  assert.ok(smoke.length >= 3, 'cần >= 3 kịch bản smoke');
  const out = mk();
  const A = path.join(out, 'W-emulator-5556');
  const keepIds = smoke.slice(0, smoke.length - 2);
  const files = keepIds.map((id) => putResult(A, id, 'pass', { run: 1, fp: 'fp-old' }));
  fs.mkdirSync(path.join(out, 'W'), { recursive: true });
  fs.writeFileSync(path.join(out, 'W', RUN_ARGS_FILE), JSON.stringify({ devices: ['emulator-5556'], tag: 'smoke', ids: [], only: null }));
  const before = files.map(md5);
  const r = spawnSync(process.execPath, ['tools/qa/parallel.mjs', '--resume', '--dry-run', '--wave', 'W', '--out', out], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp(`RESUME: giữ ${keepIds.length} PASS, chạy lại 2 \\(chưa chạy 2, lỗi 0\\)`));
  assert.match(r.stdout, /tham số lấy từ .*run-args\.json/);
  assert.deepEqual(files.map(md5), before);
  assert.equal(fs.existsSync(path.join(out, 'W', 'runs.json')), false, 'dry-run không ghi sổ cái');
});

test('gộp: kết quả mới của lượt resume (máy khác) thắng bản FAIL cũ; tổng & thời gian cộng dồn đúng', () => {
  const w = fakeWave();
  // lượt 2: s10 PASS ở máy B (bản FAIL cũ nằm ở máy A, thư mục A xếp TRƯỚC B nhưng ta đảo thứ tự để chứng minh theo thời điểm chạy), s11/s12 PASS ở máy A
  putResult(w.B, 's10', 'pass', { at: T0 + 2_000_000, fp: 'fp-new', run: 2, device: 'emulator-5558' });
  putResult(w.A, 's11', 'pass', { at: T0 + 2_001_000, fp: 'fp-new', run: 2 });
  putResult(w.A, 's12', 'pass', { at: T0 + 2_002_000, fp: 'fp-new', run: 2 });
  const m = mergeWaveDirs([w.B, w.A], { base: w.base });
  assert.equal(m.results.length, 12);
  assert.equal(m.results.find((r) => r.id === 's10').status, 'pass', 'lượt chạy sau thắng dù thư mục đứng trước');
  w.ledger.runs.push({ n: 2, startedAt: iso(T0 + 2_000_000), wallMs: 120_000, fingerprint: { id: 'fp-new', source: 'bundleMd5', catalog: 'abc1234' }, devices: ['emulator-5556', 'emulator-5558'], plannedIds: ['s10', 's11', 's12'], keptIds: ids(9), ranIds: ['s10', 's11', 's12'], rerunIds: [], notRun: [] });
  assert.equal(cumulativeWallMs(w.ledger), 720_000);
  const meta = buildResumeMeta({ ledger: w.ledger, fingerprint: { id: 'fp-new', source: 'bundleMd5', catalog: 'abc1234' }, results: m.results });
  const sum = writeMergedReport(knownSourceDirs({ out: w.out, wave: 'W', devices: ['emulator-5556', 'emulator-5558'], ledger: w.ledger }), w.base, { wave: 'W', useBase: true, resume: meta, waveMs: cumulativeWallMs(w.ledger) });
  assert.equal(sum.total, 12);
  assert.equal(sum.fail, 0);
  const s = JSON.parse(fs.readFileSync(path.join(w.base, 'summary.json'), 'utf8'));
  assert.equal(s.results.length, 12);
  assert.equal(s.meta.waveMs, 720_000, 'thời gian tường cộng dồn các lượt, không phải khoảng cách giữa các lượt');
  assert.equal(s.meta.resume.runs.length, 2);
  const md = fs.readFileSync(path.join(w.base, 'report.md'), 'utf8');
  assert.match(md, /Lượt 1 .*đã chạy 10/);
  assert.match(md, /Lượt 2 .*đã chạy 3 — s10, s11, s12/);
  assert.match(md, /PASS ở bản app cũ/);
  assert.match(md, /Thời gian tường cộng dồn các lượt: 720s/);
  // kết quả s1 (lượt 1) còn nguyên trong bản gộp
  assert.equal(JSON.parse(fs.readFileSync(path.join(w.base, 'results', 's1.json'), 'utf8')).runIndex, 1);
});

test('gộp giữ PASS từ thư mục máy đã bị thay (máy cũ không còn trong --devices)', () => {
  const w = fakeWave();
  const dirs = knownSourceDirs({ out: w.out, wave: 'W', devices: ['emulator-5560'], ledger: w.ledger });
  assert.equal(dirs.length, 2, 'lấy cả thư mục máy cũ từ sổ cái');
  writeMergedReport(dirs, w.base, { wave: 'W', useBase: true });
  assert.equal(JSON.parse(fs.readFileSync(path.join(w.base, 'summary.json'), 'utf8')).results.filter((r) => r.status === 'pass').length, 9);
});

test('checkpoint đánh số tiếp, không ghi đè checkpoint-<n> của lượt trước', () => {
  const dir = mk();
  for (const n of [1, 2, 3]) fs.writeFileSync(path.join(dir, `checkpoint-${n}.json`), `{"n":${n}}`);
  fs.writeFileSync(path.join(dir, 'checkpoint-miss.json'), '{}');
  assert.equal(nextCheckpointNumber(dir), 3);
  assert.equal(nextCheckpointNumber(path.join(dir, 'khong-co')), 0);
  const files = {}; const logs = [];
  let t = 1_000_000;
  const m = createCheckpointMonitor({ wave: 'W', total: 3, kept: 9, startN: 3, intervalMs: 300_000, now: () => t, log: (l) => logs.push(l), errLog: () => {},
    getSnapshot: () => ({ devices: {} }), getWorkers: () => 2, write: (f, text) => { files[f] = JSON.parse(text); } });
  t += 100_000;
  for (const id of ['s10', 's11', 's12']) m.recordDone({ id, serial: 'A', status: 'pass', durMs: 90_000 });
  t += 300_000;
  m.check();
  assert.ok(files['checkpoint-4.json'], Object.keys(files).join(','));
  assert.equal(files['checkpoint-4.json'].kept, 9);
  assert.match(logs[0], /^CHECKPOINT #4 .*\(\+9 PASS giữ từ lượt trước\)/);
  m.final(); // đã có checkpoint trong lượt này -> không in thêm dòng cuối
  assert.equal(Object.keys(files).filter((f) => /^checkpoint-\d+/.test(f)).length, 1);
  m.finalizeMiss({ notRun: ['x'], rerunCommand: 'cmd', keptPass: 9, resumeRuns: 3 }); // không MISS -> không ghi
  assert.equal(files['checkpoint-miss.json'], undefined);
});

test('progress.json phản ánh TOÀN WAVE: PASS giữ tính là xong, pending chỉ phần còn lại, có pid + lượt', () => {
  const dir = mk();
  const p = createProgress({ wave: 'W', dir, devices: ['A'], ids: ids(12), weights: new Map(), preDone: new Map(ids(9).map((id) => [id, 'pass'])), run: 2, pid: 777 });
  const s = JSON.parse(fs.readFileSync((p.flush(), path.join(dir, 'progress.json')), 'utf8'));
  assert.equal(s.total, 12);
  assert.equal(s.done, 9);
  assert.equal(s.pending, 3);
  assert.equal(s.kept, 9);
  assert.equal(s.run, 2);
  assert.equal(s.pid, 777);
  p.start('A', 's10', {}); p.finish('A', 's10', 'pass');
  assert.equal(p.snapshot().done, 10);
});

test('run-args: --resume không kèm tham số dùng run-args.json; tham số gõ rõ thắng; budget không kế thừa', () => {
  const saved = { devices: ['A', 'B'], tag: 'per-wave', only: null, ids: [], standard: 'B', parallelAll: true, mid: false, timeoutMin: '9', onMiss: 'warn', budgetMin: 99 };
  const a1 = applyResumeArgs(parseParallelArgs(['--resume', '--wave', 'W']), saved);
  assert.deepEqual(a1.devices, ['A', 'B']);
  assert.equal(a1.tag, 'per-wave');
  assert.equal(a1.standard, 'B');
  assert.equal(a1.parallelAll, true);
  assert.equal(a1.mid, false);
  assert.equal(a1.onMiss, 'warn');
  assert.equal(a1.budgetMin, null);
  const a2 = applyResumeArgs(parseParallelArgs(['--resume', '--wave', 'W', '--devices', 'C', '--only', 'x']), saved);
  assert.deepEqual(a2.devices, ['C']);
  assert.equal(a2.only, 'x');
  assert.equal(a2.tag, null, 'đã gõ bộ lọc thì không lấy bộ lọc cũ');
  assert.equal(a2.standard, 'C');
  const a3 = parseParallelArgs(['--resume', '--wave', 'W', '--rerun', 'a', 'b', '--rerun-pass-older-than-build']);
  assert.deepEqual(a3.rerun, ['a', 'b']);
  assert.equal(a3.rerunOlder, true);
  assert.throws(() => parseParallelArgs(['--rerun']), /--rerun cần/);
});

test('buildResumeCommand: in đúng lệnh --resume kèm bộ lọc gốc', () => {
  assert.equal(buildResumeCommand({ devices: ['A', 'B'], wave: 'w1', tag: 'per-wave' }), 'npm run qa:parallel -- --devices A,B --wave w1 --resume --tag per-wave');
  assert.equal(buildResumeCommand({ devices: ['A'], wave: 'w', out: 'D:/o', only: 'x', ids: ['i1', 'i2'], standard: 'A' }), 'npm run qa:parallel -- --devices A --wave w --resume --out D:/o --only x i1 i2');
  assert.match(buildResumeCommand({ devices: ['A', 'B'], wave: 'w', standard: 'B', parallelAll: true }), /--standard B --parallel-all$/);
});

test('computeFingerprint: bundleMd5 > APK > adb > không xác định; không phụ thuộc đĩa thật', () => {
  const log = (o) => JSON.stringify({ at: '2026-11-19T01:00:00Z', code: 0, ...o });
  const rd = (lines) => () => lines.join('\n');
  const st = () => ({ mtimeMs: 1000.4, size: 5 });
  const a = computeFingerprint({ buildLogPath: 'x', readText: rd([log({ bundleMd5: 'aaa', apk: 'p.apk' })]), statFile: st, catalog: 'c1' });
  assert.equal(a.source, 'bundleMd5');
  assert.equal(a.catalog, 'c1');
  assert.deepEqual(a.apk, { path: 'p.apk', mtimeMs: 1000, size: 5 });
  const a2 = computeFingerprint({ buildLogPath: 'x', readText: rd([log({ bundleMd5: 'aaa' }), JSON.stringify({ code: 1, bundleMd5: 'bbb' })]), statFile: st });
  assert.equal(a2.id, a.id, 'bỏ qua lượt build lỗi (code != 0)');
  const b = computeFingerprint({ buildLogPath: 'x', readText: rd([log({ apk: 'p.apk' })]), statFile: st });
  assert.equal(b.source, 'apk');
  const c = computeFingerprint({ buildLogPath: 'x', readText: () => { throw new Error('no'); }, adbInfo: { s1: { versionCode: 7, lastUpdateTime: '2026-11-19 10:00:00' } }, standard: 's1' });
  assert.equal(c.source, 'adb');
  assert.ok(c.id);
  const d = computeFingerprint({ buildLogPath: 'x', readText: () => { throw new Error('no'); } });
  assert.equal(d.id, null);
  assert.notEqual(a.id, c.id);
  assert.deepEqual(parsePackageDump('    versionCode=12 minSdk=24\n    lastUpdateTime=2026-11-19 09:00:01\n'), { versionCode: 12, lastUpdateTime: '2026-11-19 09:00:01' });
  assert.equal(parsePackageDump('Unable to find package'), null);
});

test('sổ cái & chỉ số lượt', () => {
  const dir = mk();
  assert.deepEqual(loadRuns(dir), { runs: [], video: {} });
  assert.equal(nextRunIndex({ runs: [] }, false), 1);
  assert.equal(nextRunIndex({ runs: [] }, true), 2, 'wave cũ chưa có sổ cái nhưng có kết quả = lượt 1 ngầm định');
  assert.equal(nextRunIndex({ runs: [{ n: 1 }, { n: 2 }] }, true), 3);
  saveRuns(dir, { runs: [{ n: 1, wallMs: 5 }], video: { v: { status: 'pass', runIndex: 1, runFingerprint: 'f' } } });
  const l = loadRuns(dir);
  assert.equal(l.runs.length, 1);
  assert.equal(fingerprintOfResult({ runIndex: 1 }, { runs: [{ n: 1, fingerprint: { id: 'zz' } }] }), 'zz');
  // video PASS lưu trong sổ cái -> resume giữ
  const rp = planResume({ list: [{ id: 'v' }, { id: 'w' }], prior: new Map(), ledger: l, currentFpId: 'f' });
  assert.deepEqual(rp.keep, ['v']);
  assert.deepEqual(rp.toRun, ['w']);
});

test('infra-error chỉ có trong infra/ cũng tính là lỗi (không phải chưa chạy) và được chạy lại', () => {
  const out = mk();
  const A = path.join(out, 'W-A');
  fs.mkdirSync(path.join(A, 'infra'), { recursive: true });
  fs.writeFileSync(path.join(A, 'infra', 'x.json'), JSON.stringify({ id: 'x', status: 'infra-error' }));
  putResult(A, 'y', 'pass');
  const prior = loadPrior([A], path.join(out, 'W'));
  const rp = planResume({ list: [{ id: 'x' }, { id: 'y' }, { id: 'z' }], prior: prior.byId, infraIds: prior.infraIds, ledger: { runs: [], video: {} } });
  assert.deepEqual(rp.failed, ['x']);
  assert.deepEqual(rp.notYet, ['z']);
  assert.deepEqual(rp.keep, ['y']);
});
