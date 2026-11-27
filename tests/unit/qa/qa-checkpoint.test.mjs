// Checkpoint 5 phút + trần build 7 phút: hàm thuần (tiến độ kỳ vọng, MISS/OK/đang chạy hợp lệ, mã thoát, định dạng chẩn đoán).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  resolveCheckpointConfig, expectedProgress, evaluateCheckpoint, isRunningValid, createCheckpointMonitor, createNullMonitor,
  buildRerunCommand, formatCheckpointLine, readLatestCheckpoint, formatCheckpointStatus, readResultInfo,
  CHECKPOINT_MISS_EXIT, DEFAULT_CHECKPOINT_MS,
} from '../../../tools/qa/lib/checkpoint.mjs';
import {
  resolveBuildTimeoutMin, buildExitCode, tailLines, createTailBuffer, parseAdbDevices, diagnosisHints, formatDiagnosis, longestPathUnder,
  BUILD_TIMEOUT_EXIT, DEFAULT_BUILD_TIMEOUT_MIN,
} from '../../../tools/qa/lib/build-diagnosis.mjs';
import { parseParallelArgs } from '../../../tools/qa/parallel.mjs';

const W = (o) => new Map(Object.entries(o)); // weights ms
const dev = (o = {}) => ({ state: 'idle', scenario: null, runningMs: 0, idleMs: 0, stalled: false, timeoutMs: null, ...o });

// ---------- trần build ----------
test('trần build mặc định 7 phút; env hợp lệ ghi đè; sai -> 7', () => {
  assert.equal(DEFAULT_BUILD_TIMEOUT_MIN, 7);
  assert.equal(resolveBuildTimeoutMin(undefined), 7);
  assert.equal(resolveBuildTimeoutMin(''), 7);
  assert.equal(resolveBuildTimeoutMin('abc'), 7);
  assert.equal(resolveBuildTimeoutMin('0'), 7);
  assert.equal(resolveBuildTimeoutMin('-3'), 7);
  assert.equal(resolveBuildTimeoutMin('12'), 12);
  assert.equal(resolveBuildTimeoutMin('0.5'), 0.5);
});

test('mã thoát build: quá trần = 7, lỗi giữ mã, OK = 0', () => {
  assert.equal(BUILD_TIMEOUT_EXIT, 7);
  assert.equal(buildExitCode({ timedOut: true, code: -1 }), 7);
  assert.equal(buildExitCode({ timedOut: true, code: 0 }), 7);
  assert.equal(buildExitCode({ code: 0 }), 0);
  assert.equal(buildExitCode({ code: 1 }), 1);
  assert.equal(buildExitCode({ code: 2 }), 2);
  assert.equal(buildExitCode({ code: -1 }), 1);
});

test('tailLines / createTailBuffer giữ N dòng cuối', () => {
  const text = Array.from({ length: 100 }, (_, i) => `l${i}`).join('\n') + '\n';
  const t = tailLines(text, 40);
  assert.equal(t.length, 40);
  assert.equal(t[0], 'l60');
  assert.equal(t.at(-1), 'l99');
  const b = createTailBuffer(3);
  b.push('a\nb\nc\n');
  b.push('d\ne\n');
  b.push('f');
  assert.deepEqual(b.lines(), ['d', 'e', 'f']);
  const big = createTailBuffer(40);
  for (let i = 0; i < 1000; i++) big.push(`dòng ${i}\n`);
  assert.equal(big.lines().length, 40);
  assert.equal(big.lines().at(-1), 'dòng 999');
});

test('parseAdbDevices + diagnosisHints: daemon, thiết bị offline, đường dẫn dài, hết đĩa', () => {
  const devs = parseAdbDevices('List of devices attached\nemulator-5554\toffline\nemulator-5556\tdevice\n\n');
  assert.deepEqual(devs, [{ serial: 'emulator-5554', state: 'offline' }, { serial: 'emulator-5556', state: 'device' }]);
  const hints = diagnosisHints({
    procs: [{ name: 'java.exe', pid: 1 }, { name: 'ninja.exe', pid: 2 }], adbDevices: devs,
    longestPath: { len: 255, path: 'C:\\bb\\android\\x' }, diskFreeGb: 2, phases: { syncS: 200 },
  });
  const all = hints.join('\n');
  assert.match(all, /Gradle daemon/);
  assert.match(all, /ninja\/cmake/);
  assert.match(all, /offline/);
  assert.match(all, /255 ký tự/);
  assert.match(all, /2\.0 GB/);
  assert.match(all, /đồng bộ/);
  assert.match(diagnosisHints({ adbDevices: [{ serial: 'a', state: 'device' }] }).join(''), /Không thấy dấu hiệu rõ/);
  assert.match(diagnosisHints({ adbDevices: [] }).join(''), /không thấy thiết bị/);
});

test('formatDiagnosis có đủ mục: log, tiến trình, đĩa, adb, đường dẫn, giai đoạn, gợi ý', () => {
  const text = formatDiagnosis({
    flavor: 'e2e', timeoutMin: 7, elapsedS: 421, stage: 'gradle+install', phases: { syncS: 12, cleanS: 1, gradleS: 408 },
    logTail: ['> Task :app:installRelease', 'đang cài...'], procs: [{ pid: 99, name: 'java.exe', ageS: 400, cmd: 'GradleDaemon' }],
    diskFreeGb: 80.25, adbDevices: [{ serial: 'emulator-5556', state: 'offline' }], longestPath: { len: 250, path: 'C:\\bb\\android\\deep', truncated: false }, at: '2026-11-19T00:00:00Z',
  });
  for (const re of [/trần=7 phút/, /đã chạy=421s/, /sync C:\\bb: 12s/, /xoá cache gradle: 1s/, /gradle \+ cài.*: 408s/, /2 dòng cuối log build/, /\| đang cài/, /99 java\.exe 400s GradleDaemon/, /80\.3 GB|80\.2 GB/, /emulator-5556=offline/, /250 ký tự CẢNH BÁO > 240/, /Gợi ý nguyên nhân/, /Gradle daemon/]) assert.match(text, re);
  const empty = formatDiagnosis({ flavor: 'dev', timeoutMin: 7, elapsedS: 1, phases: {} });
  assert.match(empty, /\(chưa chạy\/chưa đo\)/);
  assert.match(empty, /\(không có thiết bị\)/);
});

test('longestPathUnder tìm đường dẫn dài nhất, null nếu thiếu thư mục', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-lp-'));
  try {
    fs.mkdirSync(path.join(d, 'a', 'b', 'cccccccccc'), { recursive: true });
    fs.writeFileSync(path.join(d, 'a', 'b', 'cccccccccc', 'f.txt'), 'x');
    const r = longestPathUnder(d);
    assert.equal(r.path, path.join(d, 'a', 'b', 'cccccccccc', 'f.txt'));
    assert.equal(r.len, r.path.length);
    assert.equal(r.truncated, false);
    assert.equal(longestPathUnder(path.join(d, 'khong-co')), null);
    assert.equal(longestPathUnder(d, { maxEntries: 1 }).truncated, true);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

// ---------- cấu hình checkpoint ----------
test('resolveCheckpointConfig: mặc định 5 phút/60%/stop; cờ > env; sai -> ném lỗi', () => {
  const d = resolveCheckpointConfig({ env: {} });
  assert.deepEqual(d, { enabled: true, intervalMs: DEFAULT_CHECKPOINT_MS, minRatio: 0.6, onMiss: 'stop' });
  assert.equal(DEFAULT_CHECKPOINT_MS, 300_000);
  assert.equal(resolveCheckpointConfig({ env: { QA_CHECKPOINT_MS: '60000' } }).intervalMs, 60_000);
  assert.equal(resolveCheckpointConfig({ flagMin: '2', env: { QA_CHECKPOINT_MS: '60000' } }).intervalMs, 120_000);
  assert.equal(resolveCheckpointConfig({ env: { QA_CHECKPOINT_MIN_RATIO: '80' } }).minRatio, 0.8);
  assert.equal(resolveCheckpointConfig({ env: { QA_CHECKPOINT_MS: 'abc' } }).intervalMs, DEFAULT_CHECKPOINT_MS);
  assert.equal(resolveCheckpointConfig({ onMiss: 'warn', env: {} }).onMiss, 'warn');
  assert.equal(resolveCheckpointConfig({ noCheckpoint: true, env: {} }).enabled, false);
  assert.throws(() => resolveCheckpointConfig({ onMiss: 'x', env: {} }), /--on-miss/);
  assert.throws(() => resolveCheckpointConfig({ flagMin: '0', env: {} }), /--checkpoint-min/);
});

test('parseParallelArgs nhận --checkpoint-min=, --on-miss=, --no-checkpoint (cả dạng cách rời)', () => {
  const a = parseParallelArgs(['--devices', 'A,B', '--wave', 'w', '--checkpoint-min=2', '--on-miss=warn', 'id1']);
  assert.equal(a.checkpointMin, '2');
  assert.equal(a.onMiss, 'warn');
  assert.deepEqual(a.ids, ['id1']);
  const b = parseParallelArgs(['--devices', 'A', '--wave', 'w', '--checkpoint-min', '3', '--on-miss', 'stop', '--no-checkpoint']);
  assert.equal(b.checkpointMin, '3');
  assert.equal(b.onMiss, 'stop');
  assert.equal(b.noCheckpoint, true);
  assert.equal(parseParallelArgs(['--devices', 'A', '--wave', 'w']).onMiss, null);
});

// ---------- tiến độ kỳ vọng ----------
test('expectedProgress: tổng giây kịch bản xong so với 60% x (thời gian x số máy)', () => {
  const weights = W({ a: 100_000, b: 100_000, c: 100_000 });
  // 5 phút x 2 máy = 600s kỳ vọng; cần 360s
  const lo = expectedProgress({ doneIds: ['a', 'b'], weights, elapsedMs: 300_000, workers: 2 });
  assert.equal(lo.doneMs, 200_000);
  assert.equal(lo.expectedMs, 600_000);
  assert.equal(lo.requiredMs, 360_000);
  assert.equal(lo.ok, false);
  const hi = expectedProgress({ doneIds: ['a', 'b', 'c'], weights: W({ a: 130_000, b: 130_000, c: 130_000 }), elapsedMs: 300_000, workers: 2 });
  assert.equal(hi.ok, true);
  const exact = expectedProgress({ doneIds: ['a'], weights: W({ a: 60_000 }), elapsedMs: 100_000, workers: 1 });
  assert.equal(exact.ok, true); // đúng 60%
  assert.equal(expectedProgress({ doneIds: [], weights, elapsedMs: 0, workers: 2 }).ok, true);
  // thiếu trọng số -> 90s mặc định
  assert.equal(expectedProgress({ doneIds: ['zzz'], weights, elapsedMs: 1000, workers: 1 }).doneMs, 90_000);
  // ngưỡng đổi được
  assert.equal(expectedProgress({ doneIds: ['a', 'b'], weights, elapsedMs: 300_000, workers: 2, minRatio: 0.3 }).ok, true);
});

// ---------- MISS / OK / đang chạy hợp lệ ----------
const base = { elapsedMs: 300_000, workers: 2, weights: W({ a: 130_000, b: 130_000, c: 130_000, d: 130_000 }), remaining: 10, windowCompleted: 3, incidents: [], minRatio: 0.6 };

test('đạt: tiến độ đủ, không sự cố, có kịch bản xong -> OK', () => {
  const ev = evaluateCheckpoint({ ...base, doneIds: ['a', 'b', 'c'], devices: { A: dev({ scenario: 'd', runningMs: 20_000, timeoutMs: 300_000 }), B: dev() } });
  assert.equal(ev.verdict, 'OK');
  assert.deepEqual(ev.reasons, []);
});

test('MISS (a): tiến độ < ngưỡng', () => {
  const ev = evaluateCheckpoint({ ...base, doneIds: ['a'], devices: { A: dev(), B: dev() } });
  assert.equal(ev.verdict, 'MISS');
  assert.match(ev.reasons[0], /tiến độ thấp/);
});

test('MISS (b): có sự cố FAIL/timeout/stall/infra/máy mất dù tiến độ đủ; retry chỉ là ghi chú', () => {
  for (const type of ['fail', 'timeout', 'stall', 'infra', 'device-lost']) {
    const ev = evaluateCheckpoint({ ...base, doneIds: ['a', 'b', 'c'], devices: {}, incidents: [{ type, id: 'x', serial: 'A' }] });
    assert.equal(ev.verdict, 'MISS', type);
    assert.match(ev.reasons.join(), /sự cố/);
  }
  const retry = evaluateCheckpoint({ ...base, doneIds: ['a', 'b', 'c'], devices: {}, incidents: [{ type: 'retry', id: 'x' }] });
  assert.equal(retry.verdict, 'OK');
  assert.match(retry.notes.join(), /retry: x/);
});

test('MISS (b): máy đang stall (cờ stalled) dù chưa có sự cố ghi nhận', () => {
  const ev = evaluateCheckpoint({ ...base, doneIds: ['a', 'b', 'c'], devices: { A: dev({ scenario: 'd', runningMs: 400_000, idleMs: 200_000, stalled: true, timeoutMs: 900_000 }) } });
  assert.equal(ev.verdict, 'MISS');
  assert.match(ev.reasons.join(), /stall d@A/);
});

test('MISS (c): cả cửa sổ không kịch bản nào xong và máy không chạy/quá timeout', () => {
  const idle = evaluateCheckpoint({ ...base, doneIds: ['a', 'b', 'c'], windowCompleted: 0, devices: { A: dev(), B: dev() } });
  assert.equal(idle.verdict, 'MISS');
  assert.match(idle.reasons.join(), /không máy nào đang chạy/);
  const over = evaluateCheckpoint({ ...base, doneIds: ['a', 'b', 'c'], windowCompleted: 0, devices: { A: dev({ scenario: 'd', runningMs: 400_000, timeoutMs: 300_000 }), B: dev({ scenario: 'e', runningMs: 10_000, timeoutMs: 300_000 }) } });
  assert.equal(over.verdict, 'MISS');
  assert.match(over.reasons.join(), /quá timeout\/stall/);
});

test('đang chạy hợp lệ: không kịch bản xong nhưng mọi máy chạy chưa vượt timeout/stall -> không MISS (kể cả tiến độ thấp)', () => {
  const ev = evaluateCheckpoint({
    ...base, doneIds: [], windowCompleted: 0,
    devices: { A: dev({ scenario: 'a', runningMs: 250_000, timeoutMs: 450_000 }), B: dev({ scenario: 'b', runningMs: 100_000, timeoutMs: 450_000 }) },
  });
  assert.equal(ev.verdict, 'OK');
  assert.equal(ev.validRunning, true);
  assert.match(ev.notes.join(), /đang chạy hợp lệ/);
  assert.equal(isRunningValid(dev({ scenario: 'a', runningMs: 1, timeoutMs: null })), true);
  assert.equal(isRunningValid(dev()), false);
});

test('đang chạy hợp lệ NHƯNG có sự cố trong cửa sổ -> vẫn MISS', () => {
  const ev = evaluateCheckpoint({
    ...base, doneIds: [], windowCompleted: 0, incidents: [{ type: 'fail', id: 'x', serial: 'A' }],
    devices: { A: dev({ scenario: 'a', runningMs: 100_000, timeoutMs: 450_000 }) },
  });
  assert.equal(ev.verdict, 'MISS');
});

test('hết kịch bản (remaining 0): không xét tiến độ/không-hoàn-thành', () => {
  const ev = evaluateCheckpoint({ ...base, doneIds: ['a'], remaining: 0, windowCompleted: 0, devices: { A: dev() } });
  assert.equal(ev.verdict, 'OK');
});

test('mã thoát checkpoint MISS là 6', () => assert.equal(CHECKPOINT_MISS_EXIT, 6));

// ---------- vòng giám sát (đồng hồ giả) ----------
function harness(over = {}) {
  let t = 1_000_000;
  const logs = [];
  const files = {};
  const snap = { devices: { A: dev(), B: dev() } };
  const m = createCheckpointMonitor({
    wave: 'w1', intervalMs: 300_000, minRatio: 0.6, onMiss: 'stop', total: 10, weights: W({ a: 130_000, b: 130_000, c: 130_000, d: 130_000 }),
    getSnapshot: () => snap, getWorkers: () => 2, now: () => t, log: (l) => logs.push(l), errLog: (l) => logs.push(`ERR ${l}`),
    write: (f, text) => { files[f] = JSON.parse(text); }, ...over,
  });
  return { m, logs, files, snap, advance: (ms) => { t += ms; } };
}

test('monitor: OK -> một dòng CHECKPOINT + checkpoint-1.json, không dừng', () => {
  const h = harness();
  h.advance(250_000);
  for (const id of ['a', 'b', 'c']) h.m.recordDone({ id, serial: 'A', status: 'pass' });
  h.advance(50_000);
  const r = h.m.check();
  assert.equal(r.verdict, 'OK');
  assert.equal(h.logs.length, 1);
  assert.match(h.logs[0], /^CHECKPOINT #1 wave=w1 t=\+5m00s xong 3\/10 .*\| OK /);
  assert.ok(!h.logs[0].includes('\n'));
  assert.equal(h.files['checkpoint-1.json'].verdict, 'OK');
  assert.equal(h.files['checkpoint-1.json'].done, 3);
  assert.equal(h.m.stopped(), false);
  assert.equal(h.files['checkpoint-miss.json'], undefined);
});

test('monitor: FAIL trong cửa sổ -> MISS, stopped, checkpoint-miss.json, finalizeMiss ghi lệnh chạy lại', () => {
  const h = harness();
  h.advance(100_000);
  for (const id of ['a', 'b', 'c']) h.m.recordDone({ id, serial: 'A', status: id === 'b' ? 'fail' : 'pass', durMs: 120_000 });
  h.snap.devices.B = dev({ state: 'running', scenario: 'd', runningMs: 200_000, timeoutMs: 450_000 });
  h.advance(200_000);
  const r = h.m.check();
  assert.equal(r.verdict, 'MISS');
  assert.equal(h.m.stopped(), true);
  assert.match(h.logs[0], /^CHECKPOINT #1 .*MISS: sự cố trong cửa sổ: fail b@A/);
  assert.match(h.logs[1], /^CHECKPOINT-MISS wave=w1 #1 .*chậm nhất: d@B/);
  const miss = h.files['checkpoint-miss.json'];
  assert.equal(miss.checkpoint, 1);
  assert.equal(miss.diagnosis.errors[0].type, 'fail');
  assert.equal(miss.diagnosis.slowestRunning.id, 'd');
  h.m.finalizeMiss({ notRun: ['x', 'y'], rerunCommand: buildRerunCommand({ devices: ['A', 'B'], wave: 'w1', ids: ['x', 'y'] }) });
  assert.deepEqual(h.files['checkpoint-miss.json'].notRun, ['x', 'y']);
  assert.equal(h.files['checkpoint-miss.json'].rerunCommand, 'npm run qa:parallel -- --devices A,B --wave w1 x y');
  assert.match(h.logs.at(-1), /ERR CHECKPOINT-MISS: wave dừng, 2 kịch bản chưa chạy/);
});

test('monitor --on-miss=warn: MISS chỉ cảnh báo, không stopped', () => {
  const h = harness({ onMiss: 'warn' });
  h.advance(300_000);
  h.m.recordIncident('stall', { id: 'a', serial: 'A' });
  const r = h.m.check();
  assert.equal(r.verdict, 'MISS');
  assert.equal(h.m.stopped(), false);
  assert.match(h.logs[1], /chỉ cảnh báo/);
});

test('monitor: sự cố của cửa sổ trước không tính lại ở cửa sổ sau', () => {
  const h = harness({ onMiss: 'warn', minRatio: 0.3 });
  h.advance(100_000);
  h.m.recordIncident('infra', { id: 'a' });
  h.advance(200_000);
  assert.equal(h.m.check().verdict, 'MISS');
  h.advance(300_000);
  for (const id of ['a', 'b', 'c', 'd']) h.m.recordDone({ id, serial: 'A', status: 'pass' });
  h.snap.devices.A = dev({ scenario: 'e', runningMs: 5000, timeoutMs: 450_000 });
  assert.equal(h.m.check().verdict, 'OK');
  assert.ok(h.files['checkpoint-2.json']);
});

test('monitor: recordDone tự phân loại fail/timeout/stall/infra/retry', () => {
  const h = harness({ onMiss: 'warn' });
  h.advance(10_000);
  h.m.recordDone({ id: 'a', serial: 'A', status: 'fail', failClass: 'timeout' });
  h.m.recordDone({ id: 'b', serial: 'A', status: 'fail', failClass: 'stall' });
  h.m.recordDone({ id: 'c', serial: 'A', status: 'infra-error' });
  h.m.recordDone({ id: 'd', serial: 'A', status: 'pass', retried: true });
  h.advance(10_000);
  h.m.check();
  assert.deepEqual(h.files['checkpoint-1.json'].incidents.map((i) => i.type), ['timeout', 'stall', 'infra', 'retry']);
});

test('monitor: wave ngắn hơn chu kỳ vẫn in 1 dòng CHECKPOINT cuối; không in thêm nếu đã có checkpoint', () => {
  const h = harness();
  h.advance(60_000);
  for (const id of ['a', 'b', 'c', 'd']) h.m.recordDone({ id, serial: 'A', status: 'pass' });
  h.m.final();
  assert.equal(h.logs.filter((l) => l.startsWith('CHECKPOINT ')).length, 1);
  assert.match(h.logs[0], /^CHECKPOINT #1 \(cuối\)/);
  assert.equal(h.files['checkpoint-1.json'].final, true);
  const h2 = harness();
  h2.advance(300_000);
  h2.m.check();
  h2.m.final();
  assert.equal(h2.logs.filter((l) => l.startsWith('CHECKPOINT ')).length, 1);
});

test('monitor: check cuối (wave đã xong) không đặt stopped', () => {
  const h = harness({ total: 1 });
  h.advance(30_000);
  h.m.recordDone({ id: 'a', serial: 'A', status: 'fail' });
  h.m.final();
  assert.match(h.logs.join('\n'), /CHECKPOINT-MISS/);
  assert.equal(h.m.stopped(), false);
});

test('monitor: start/stop dùng timer tiêm được với chu kỳ đúng', () => {
  const calls = [];
  const h = harness({ setTimer: (fn, ms) => { calls.push(ms); return { unref() {} }; }, clearTimer: () => calls.push('clear') });
  h.m.start();
  h.m.start();
  h.m.stop();
  assert.deepEqual(calls, [300_000, 'clear']);
});

test('createNullMonitor: no-op, không bao giờ stopped', () => {
  const n = createNullMonitor();
  n.recordDone({}); n.recordIncident('fail'); n.start(); n.final();
  assert.equal(n.stopped(), false);
});

test('buildRerunCommand: có/không --out', () => {
  assert.equal(buildRerunCommand({ devices: ['A', 'B'], wave: 'w', ids: ['x'] }), 'npm run qa:parallel -- --devices A,B --wave w x');
  assert.equal(buildRerunCommand({ devices: ['A'], wave: 'w', ids: [], out: 'D:/o' }), 'npm run qa:parallel -- --devices A --wave w --out D:/o');
});

// ---------- đọc/hiển thị ----------
test('readLatestCheckpoint + formatCheckpointStatus (qa:status): checkpoint mới nhất + MISS', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-cp-'));
  try {
    assert.deepEqual(readLatestCheckpoint(d), { latest: null, miss: null });
    assert.match(formatCheckpointStatus({ latest: null, miss: null })[0], /chưa có/);
    const prog = { doneMs: 100_000, expectedMs: 600_000, ratio: 0.17, minRatio: 0.6, ok: false };
    fs.writeFileSync(path.join(d, 'checkpoint-1.json'), JSON.stringify({ n: 1, at: 'T1', elapsedMs: 300_000, verdict: 'OK', done: 3, total: 9, progress: prog, reasons: [] }));
    fs.writeFileSync(path.join(d, 'checkpoint-10.json'), JSON.stringify({ n: 10, at: 'T10', elapsedMs: 3_000_000, verdict: 'MISS', done: 5, total: 9, progress: prog, reasons: ['sự cố'] }));
    fs.writeFileSync(path.join(d, 'checkpoint-2.json'), JSON.stringify({ n: 2, at: 'T2', elapsedMs: 600_000, verdict: 'OK', done: 4, total: 9, progress: prog, reasons: [] }));
    fs.writeFileSync(path.join(d, 'checkpoint-miss.json'), JSON.stringify({ checkpoint: 10, onMiss: 'stop', reasons: ['sự cố'], diagnosis: { slowestRunning: { id: 's', serial: 'A', runningMs: 61_000 } }, notRun: ['q'], rerunCommand: 'npm run qa:parallel -- x' }));
    const cp = readLatestCheckpoint(d);
    assert.equal(cp.latest.n, 10);
    const txt = formatCheckpointStatus(cp).join('\n');
    assert.match(txt, /#10 .*MISS, xong 5\/9/);
    assert.match(txt, /CHECKPOINT MISS \(#10, stop\)/);
    assert.match(txt, /chậm nhất: s@A/);
    assert.match(txt, /chưa chạy 1 kịch bản.*npm run qa:parallel/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('readResultInfo: results trước infra; thiếu -> no-result', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-ri-'));
  try {
    assert.equal(readResultInfo(d, 'x').status, 'no-result');
    fs.mkdirSync(path.join(d, 'infra'));
    fs.writeFileSync(path.join(d, 'infra', 'x.json'), JSON.stringify({ status: 'infra-error', attempts: [{}, {}] }));
    assert.deepEqual(readResultInfo(d, 'x'), { status: 'infra-error', failClass: null, retried: true });
    fs.mkdirSync(path.join(d, 'results'));
    fs.writeFileSync(path.join(d, 'results', 'x.json'), JSON.stringify({ status: 'fail', failClass: 'stall', attempts: [{}] }));
    assert.deepEqual(readResultInfo(d, 'x'), { status: 'fail', failClass: 'stall', retried: false });
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('formatCheckpointLine là một dòng bắt đầu bằng "CHECKPOINT "', () => {
  const ev = evaluateCheckpoint({ ...base, doneIds: ['a', 'b', 'c'], devices: {} });
  const line = formatCheckpointLine({ n: 3, wave: 'w', elapsedMs: 900_000, done: 3, total: 9, evaluation: ev, devices: { A: dev({ scenario: 's', runningMs: 65_000 }), B: dev({ state: 'dead' }) } });
  assert.match(line, /^CHECKPOINT #3 wave=w t=\+15m00s xong 3\/9/);
  assert.match(line, /A: s 1m05s; B: MẤT/);
  assert.ok(!/\n/.test(line));
});
