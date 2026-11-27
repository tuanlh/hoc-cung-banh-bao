// Test độ bền hạ tầng QA (node:test; npm run qa:unit): host ngủ, timeout theo thời gian chạy thực, kill cây tiến trình,
// phân loại infra/timeout, retry có giới hạn, bằng chứng, thời lượng/shard/hàng đợi động, keep-awake, tham số wave.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runAsync, findProcesses, createSuspendMonitor } from '../../../tools/qa/env.mjs';
import { parseArgs, validateWaveName, selectScenarios, loadDurations, shardScenarios, runWithRetries, saveResult, saveAttemptFile, priorAttemptCount, isAttemptFile } from '../../../tools/qa/snap.mjs';
import { loadResults } from '../../../tools/qa/report.mjs';
import { captureFailureEvidence, foregroundPackage, extractFocus } from '../../../tools/qa/lib/evidence.mjs';
import { keepAwakeEnabled, startKeepAwake } from '../../../tools/qa/lib/keepAwake.mjs';
import { estimateDuration, scenarioKind, pickDurations, lptOrder, runDynamicQueue, isValidDurationRecord } from '../../../tools/qa/lib/schedule.mjs';
import { planParallel, parseParallelArgs, retryCap, wasRetried } from '../../../tools/qa/parallel.mjs';
import timingLib from '../../../tools/qa/lib/timing.cjs';

const { classifyAttempt, createRetryBudget, statusLabel, isInfraFailure } = timingLib;
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const blockLoop = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const NODE_SLEEP = (ms) => `"setTimeout(function(){},${ms})"`;

// ---------------- runAsync: suspend / timeout / kill ----------------
test('runAsync: host ngủ (chặn vòng lặp 5s, ngưỡng 3s) -> suspended, KHÔNG bắn timeout sai', async () => {
  const logFile = path.join(tmp('qa-susp-'), 'x.log');
  const p = runAsync('node', ['-e', NODE_SLEEP(6500)], { logFile, timeoutMs: 4000, heartbeatMs: 200, suspendGapMs: 3000 });
  await sleep(500);
  blockLoop(5000);
  const r = await p;
  assert.equal(r.code, 0);
  assert.equal(r.timedOut, undefined);
  assert.equal(r.suspended, true);
  assert.ok(r.suspendedMs >= 4000, `suspendedMs=${r.suspendedMs}`);
});

test('runAsync: timeout tính theo thời gian chạy thực (trừ phần ngủ) và kill đã xác nhận', async () => {
  const logFile = path.join(tmp('qa-susp2-'), 'x.log');
  const t0 = Date.now();
  const p = runAsync('node', ['-e', NODE_SLEEP(30000)], { logFile, timeoutMs: 1500, heartbeatMs: 100, suspendGapMs: 1000 });
  await sleep(300);
  blockLoop(3000);
  const r = await p;
  assert.equal(r.timedOut, true);
  assert.equal(r.suspended, true);
  assert.ok(Date.now() - t0 > 4000, 'timer phải chờ đủ 1500ms THỰC sau khi trừ phần ngủ');
  assert.match(fs.readFileSync(logFile, 'utf8'), /Hết thời gian 1500ms.*host ngủ/);
});

test('createSuspendMonitor: gap > ngưỡng cộng (gap - nhịp) vào suspendedMs (đồng hồ giả)', () => {
  let t = 1000;
  const m = createSuspendMonitor({ heartbeatMs: 5000, gapMs: 60000, now: () => t });
  t += 5000; m.tick();
  assert.equal(m.suspended, false);
  t += 1_260_000; m.tick();
  assert.equal(m.suspendedMs, 1_255_000);
  assert.ok(m.resumedAt);
  m.stop();
});

test('runAsync: kill cây cmd -> node cha -> node con, sau kill không còn tiến trình, killVerified=true', { skip: process.platform !== 'win32' }, async () => {
  const dir = tmp('qa-kill-');
  const marker = `qa-kill-marker-${process.pid}-${Date.now()}`;
  const parent = path.join(dir, 'parent.cjs');
  fs.writeFileSync(parent, `const {spawn}=require('child_process');
spawn(process.execPath,['-e','setTimeout(function(){},60000)',process.argv[2]],{stdio:'ignore'});
setTimeout(function(){},60000);`);
  const r = await runAsync('node', [`"${parent}"`, marker], { logFile: path.join(dir, 'x.log'), timeoutMs: 2500, killNeedles: [marker] });
  assert.equal(r.timedOut, true);
  assert.equal(r.killVerified, true);
  assert.deepEqual(findProcesses([marker]), []);
});

// ---------------- phân loại ----------------
test('classifyAttempt: suspended -> infra; timeout thật -> timeout; lỗi driver Maestro -> infra; hierarchy không JSON -> infra', () => {
  assert.equal(classifyAttempt({ flowOk: false, timedOut: true, suspended: true }).kind, 'infra');
  assert.equal(classifyAttempt({ flowOk: false, timedOut: true, suspended: false }).kind, 'timeout');
  assert.equal(classifyAttempt({ flowOk: true }).kind, 'ok');
  assert.equal(classifyAttempt({ flowOk: false, text: 'assertion failed: text not visible' }).kind, 'fail');
  assert.equal(classifyAttempt({ flowOk: false, text: 'x' }).kind, 'fail');
  assert.equal(classifyAttempt({ flowOk: false, text: 'Device server died during deviceInfo on emulator-5556' }).kind, 'infra');
  assert.equal(classifyAttempt({ flowOk: true, hierarchyError: 'Không tìm thấy JSON trong đầu ra maestro hierarchy' }).reason, 'hierarchy-no-json');
  assert.equal(classifyAttempt({ flowOk: false, text: 'x', resumedRecently: true, foreground: 'com.android.launcher3', appId: 'com.banhbao.hoccung' }).kind, 'infra');
  assert.equal(classifyAttempt({ flowOk: false, text: 'x', resumedRecently: true, foreground: 'com.banhbao.hoccung', appId: 'com.banhbao.hoccung' }).kind, 'fail');
  assert.equal(classifyAttempt({ flowOk: false, text: 'x', resumedRecently: false, foreground: 'com.android.launcher3', appId: 'com.banhbao.hoccung' }).kind, 'fail');
});

test('INFRA_PATTERNS: DeviceServerDiedException / UNAVAILABLE (driver Maestro chết khi deviceInfo)', () => {
  const log = `io.grpc.StatusRuntimeException: UNAVAILABLE: io exception
Caused by: java.io.IOException: Command failed (tcp:64169): closed
maestro.cli.DeviceServerDiedException: Device server died during deviceInfo on emulator-5556`;
  assert.equal(isInfraFailure(log, false), true);
  assert.equal(isInfraFailure('DeviceServerDiedException', false), true);
  assert.equal(isInfraFailure('StatusRuntimeException: UNAVAILABLE', false), true);
  assert.equal(isInfraFailure('Assertion is false: "Bắt đầu" is visible', false), false);
});

// ---------------- retry có giới hạn ----------------
const mkR = (id, status, extra = {}) => ({ id, status, flowOk: status === 'pass', timing: { startedAt: 'x', totalMs: 1000 }, ...extra });

test('runWithRetries: infra rồi pass -> PASS (flaky, attempt 2); bằng chứng thu TRƯỚC retry; dọn driver trước retry', async () => {
  const order = [];
  const seq = [mkR('a', 'infra-error', { infra: true, infraReason: 'infra-pattern' }), mkR('a', 'pass')];
  const { result, lost } = await runWithRetries({ id: 'a' }, {
    attemptFn: async () => { order.push('run'); return seq.shift(); },
    budget: createRetryBudget({ total: 10 }),
    captureFn: () => { order.push('evidence'); return { dir: 'evidence/a/attempt-1' }; },
    cleanFn: () => order.push('clean'),
  });
  assert.equal(lost, false);
  assert.deepEqual(order, ['run', 'evidence', 'clean', 'run']);
  assert.equal(result.status, 'pass');
  assert.equal(result.attempts.length, 2);
  assert.equal(statusLabel(result), 'PASS (flaky, attempt 2)');
});

test('runWithRetries: tối đa 2 lần chạy; fail game không retry; timeout retry 1 lần', async () => {
  let n = 0;
  const alwaysTimeout = async () => { n++; return mkR('t', 'fail', { failClass: 'timeout', timedOut: true }); };
  const r1 = await runWithRetries({ id: 't' }, { attemptFn: alwaysTimeout, budget: createRetryBudget({ total: 10 }), captureFn: () => ({ dir: 'e' }) });
  assert.equal(n, 2);
  assert.equal(r1.result.status, 'fail');
  assert.equal(r1.result.attempts.length, 2);
  let m = 0;
  const r2 = await runWithRetries({ id: 'g' }, { attemptFn: async () => { m++; return mkR('g', 'fail', { failClass: undefined }); }, budget: createRetryBudget({ total: 10 }) });
  assert.equal(m, 1);
  assert.equal(r2.result.attempts.length, 1);
});

test('retry: mỗi wave tối đa 15% số kịch bản; vượt -> dừng retry và báo (retrySuppressed)', async () => {
  const budget = createRetryBudget({ total: 20 }); // cap = 3
  assert.equal(budget.cap, 3);
  const results = [];
  for (let i = 0; i < 5; i++) {
    const id = `s${i}`;
    const { result } = await runWithRetries({ id }, { attemptFn: async () => mkR(id, 'infra-error', { infra: true }), budget });
    results.push(result);
  }
  assert.equal(results.filter((r) => r.attempts.length === 2).length, 3);
  assert.equal(results.filter((r) => r.retrySuppressed).length, 2);
  assert.deepEqual(budget.suppressed, ['s3', 's4']);
  assert.equal(createRetryBudget({ total: 3 }).cap, 3);
  assert.equal(retryCap(5), 3);
  assert.equal(retryCap(100), 15);
  assert.equal(createRetryBudget({ total: 3, limit: 0 }).tryConsume('x'), false);
  assert.equal(retryCap(47), 7);
});

test('runWithRetries: fail ngay sau khi thức mà app ở launcher -> đổi thành infra và retry', async () => {
  const seq = [mkR('l', 'fail', { resumedRecently: true }), mkR('l', 'pass')];
  const { result } = await runWithRetries({ id: 'l' }, {
    attemptFn: async () => seq.shift(), budget: createRetryBudget({ total: 10 }),
    captureFn: () => ({ dir: 'e', foreground: 'com.android.launcher3' }),
  });
  assert.equal(result.attempts[0].status, 'infra-error');
  assert.equal(result.attempts[0].infraReason, 'launcher-after-resume');
  assert.equal(result.status, 'pass');
});

test('runWithRetries: thiết bị mất giữa chừng -> lost, không trả kết quả', async () => {
  const { result, lost } = await runWithRetries({ id: 'd' }, { attemptFn: async () => mkR('d', 'infra-error', { infra: true }), budget: createRetryBudget({ total: 10 }), ensureFn: () => false });
  assert.equal(lost, true);
  assert.equal(result, null);
});

// ---------------- lưu kết quả / report ----------------
test('saveResult: giữ attempts của lần cũ (priorRun); attempt files không lẫn vào loadResults/loadDurations', () => {
  const wave = tmp('qa-save-');
  const first = mkR('x', 'fail', { attempts: [{ attempt: 1, status: 'fail' }] });
  saveAttemptFile(wave, first, 1);
  saveResult(wave, first);
  assert.equal(priorAttemptCount(wave, 'x'), 1);
  const second = mkR('x', 'pass', { attempts: [{ attempt: 1, status: 'pass' }] });
  saveAttemptFile(wave, second, priorAttemptCount(wave, 'x') + 1);
  saveResult(wave, second);
  const saved = JSON.parse(fs.readFileSync(path.join(wave, 'results', 'x.json'), 'utf8'));
  assert.deepEqual(saved.attempts.map((a) => [a.attempt, a.status, !!a.priorRun]), [[1, 'fail', true], [1, 'pass', false]]);
  assert.equal(statusLabel(saved), 'PASS'); // chạy lại sau lần FAIL cũ KHÔNG bị gọi là flaky
  assert.ok(fs.existsSync(path.join(wave, 'results', 'x.attempt-2.json')));
  assert.equal(loadResults(wave).length, 1);
  assert.equal(isAttemptFile('x.attempt-2.json'), true);
  assert.equal(isAttemptFile('x.json'), false);
  // infra không đè kết quả thật
  saveResult(wave, mkR('x', 'infra-error', { infra: true }));
  assert.equal(JSON.parse(fs.readFileSync(path.join(wave, 'results', 'x.json'), 'utf8')).status, 'pass');
});

// ---------------- bằng chứng ----------------
test('captureFailureEvidence: ghi đủ tệp, chép maestro.log, nhận ra foreground; lỗi một bước không chặn bước khác', () => {
  const dir = path.join(tmp('qa-ev-'), 'ev');
  const src = path.join(tmp('qa-evlog-'), 'maestro.log');
  fs.writeFileSync(src, 'LOG');
  const calls = [];
  const adbFn = (serial, args) => {
    calls.push(args.join(' '));
    if (args.includes('window')) return { stdout: 'x\n  mCurrentFocus=Window{abc u0 com.android.launcher3/com.android.launcher3.Launcher}\n  mFocusedApp=ActivityRecord{..}\ny' };
    if (args.includes('crash')) throw new Error('boom');
    return { stdout: `out:${args.join(' ')}` };
  };
  const ev = captureFailureEvidence('emulator-5556', dir, { adbFn, screencapFn: (s, f) => fs.writeFileSync(f, 'PNG'), logFiles: [{ src, name: 'maestro.log' }] });
  for (const f of ['screen.png', 'ui.xml', 'logcat.txt', 'exit-info.txt', 'focus.txt', 'maestro.log']) assert.ok(fs.existsSync(path.join(dir, f)), f);
  assert.ok('logcat-crash.txt' in ev.errors);
  assert.equal(ev.foreground, 'com.android.launcher3');
  assert.ok(calls.some((c) => /logcat -d -t 2000/.test(c)) && calls.some((c) => /exit-info com\.banhbao\.hoccung/.test(c)));
  assert.equal(fs.readFileSync(path.join(dir, 'maestro.log'), 'utf8'), 'LOG');
  assert.equal(foregroundPackage('mCurrentFocus=Window{1 u0 com.banhbao.hoccung/com.banhbao.hoccung.MainActivity}'), 'com.banhbao.hoccung');
  assert.match(extractFocus('a\nmCurrentFocus=x\nb'), /mCurrentFocus=x/);
});

// ---------------- thời lượng / shard / hàng đợi ----------------
const kinds = (n, prefix) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${String(i).padStart(2, '0')}`, flow: `flows/${prefix === 'lesson' ? 'lessons' : prefix}/x.yaml` }));

test('estimateDuration theo loại; review kéo thả +110s', () => {
  assert.equal(estimateDuration({ id: 'lesson-hello-talk', flow: 'flows/lessons/play-lesson.yaml' }), 113_000);
  assert.equal(estimateDuration({ id: 'lesson-alphabet-2', flow: 'flows/lessons/play-lesson.yaml' }), 190_000);
  assert.equal(estimateDuration({ id: 'review-hello', flow: 'flows/review/hello-review.yaml' }), 154_000);
  assert.equal(estimateDuration({ id: 'review-things-toys', flow: 'flows/review/x.yaml', after: ['drag-correct-all'] }), 264_000);
  assert.equal(estimateDuration({ id: 'system-rest', flow: 'flows/system/rest.yaml' }), 72_000);
  assert.equal(scenarioKind({ id: 'count-correct' }), 'other');
});

test('shard thiếu số đo: không round-robin, tải ước lượng lệch < 5%', () => {
  const l = [...kinds(20, 'lesson'), ...kinds(10, 'review'), ...kinds(8, 'system'), { id: 'lesson-alphabet-2' }, { id: 'lesson-alphabet-4' }, { id: 'lesson-alphabet-6' }];
  const loads = [1, 2, 3].map((i) => shardScenarios(l, { index: i, total: 3 }).reduce((a, s) => a + estimateDuration(s), 0));
  const max = Math.max(...loads);
  const min = Math.min(...loads);
  assert.ok((max - min) / max < 0.05, `lệch ${loads}`);
  const got = [1, 2, 3].flatMap((i) => shardScenarios(l, { index: i, total: 3 }).map((s) => s.id));
  assert.equal(new Set(got).size, l.length);
  // thiếu đúng 1 số đo -> vẫn LPT (khác round-robin cũ)
  const w = Object.fromEntries(l.map((s) => [s.id, estimateDuration(s)]));
  delete w['lesson-00'];
  const l2 = [1, 2].map((i) => shardScenarios(l, { index: i, total: 2 }, (s) => w[s.id]).reduce((a, s) => a + estimateDuration(s), 0));
  assert.ok(Math.abs(l2[0] - l2[1]) / Math.max(...l2) < 0.05);
});

test('loadDurations: trung vị 3 lượt hợp lệ gần nhất theo mtime; loại infra/flow lỗi/suspended/timeout/attempt>1/outlier; bỏ trùng bản gộp', () => {
  const out = tmp('qa-dur-');
  let tick = 1_700_000_000;
  const put = (wave, id, ms, extra = {}, startedAt) => {
    const f = path.join(out, wave, 'results', `${id}.json`);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify({ id, status: 'pass', flowOk: true, timing: { startedAt: startedAt ?? `s${tick}`, totalMs: ms }, ...extra }));
    tick += 10;
    fs.utimesSync(f, tick, tick);
  };
  // lesson-a: cũ -> mới: 500s(cũ, ngoài cửa sổ), 100, 110, 120, rồi các lượt không hợp lệ mới hơn
  put('w1', 'lesson-a', 500_000); put('w2', 'lesson-a', 100_000); put('w3', 'lesson-a', 110_000); put('w4', 'lesson-a', 120_000);
  put('w5', 'lesson-a', 999_000, { status: 'infra-error', infra: true });
  put('w6', 'lesson-a', 888_000, { flowOk: false });
  put('w7', 'lesson-a', 777_000, { suspendedMs: 1_200_000 });
  put('w8', 'lesson-a', 666_000, { failClass: 'timeout' });
  put('w9', 'lesson-a', 555_000, { attempt: 2 });
  assert.equal(loadDurations(out).get('lesson-a'), 110_000);
  // outlier > 3x trung vị cùng loại bị loại: lesson-b có 1 lượt 900s (trung vị loại ~110s) và 1 lượt 100s
  put('w1', 'lesson-b', 100_000); put('w2', 'lesson-b', 900_000); put('w3', 'lesson-c', 105_000);
  assert.equal(loadDurations(out).get('lesson-b'), 100_000);
  // trùng bản gộp (cùng id + startedAt ở 2 thư mục) chỉ tính 1 lần
  put('m1', 'lesson-d', 80_000, {}, 'same'); put('m2', 'lesson-d', 80_000, {}, 'same'); put('m3', 'lesson-d', 200_000, {}, 'other');
  assert.equal(loadDurations(out).get('lesson-d'), 140_000);
  assert.equal(isValidDurationRecord({ id: 'x', status: 'pass', timing: { totalMs: 1 } }), true);
  assert.equal(pickDurations([]).size, 0);
});

test('hàng đợi động: LPT giảm dần; máy nhanh nhận nhiều hơn; mỗi kịch bản chạy đúng 1 lần; máy chết trả lại hàng đợi', async () => {
  const items = ['s1', 's2', 's3', 's4', 's5', 's6'].map((id, i) => ({ id, flow: 'flows/lessons/x.yaml', ms: (i + 1) * 10 }));
  const order = lptOrder(items, (s) => s.ms).map((s) => s.id);
  assert.deepEqual(order, ['s6', 's5', 's4', 's3', 's2', 's1']);
  const ran = [];
  const q = await runDynamicQueue(order, ['fast', 'slow'], async (w, id) => { ran.push(id); await sleep(w === 'fast' ? 5 : 60); });
  assert.equal(ran.length, 6);
  assert.equal(new Set(ran).size, 6);
  assert.ok(q.assigned.fast.length > q.assigned.slow.length, JSON.stringify(q.assigned));
  assert.deepEqual(q.left, []);
  // máy B chết ở kịch bản đầu: kịch bản trả lại, máy A chạy hết
  const done = [];
  const q2 = await runDynamicQueue(['a', 'b', 'c'], ['A', 'B'], async (w, id) => {
    if (w === 'B') return { requeue: true, dead: true };
    await sleep(5); done.push(id); return {};
  });
  assert.deepEqual(done.sort(), ['a', 'b', 'c']);
  assert.deepEqual(q2.left, []);
});

test('planParallel: queue LPT theo số đo hoặc ước lượng; --static giữ shard cũ', () => {
  const l = [{ id: 'system-x', type: 'snap', flow: 'flows/system/x.yaml' }, { id: 'review-y', type: 'snap', flow: 'flows/review/y.yaml' }, { id: 'lesson-z', type: 'snap', flow: 'flows/lessons/z.yaml' }];
  const a = parseParallelArgs(['--devices', 'A,B', '--wave', 'w']);
  assert.deepEqual(planParallel(l, a).queue, ['review-y', 'lesson-z', 'system-x']);
  assert.deepEqual(planParallel(l, a, new Map([['system-x', 999_999]])).queue[0], 'system-x');
  assert.equal(parseParallelArgs(['--devices', 'A', '--wave', 'w', '--static']).static, true);
  assert.throws(() => parseParallelArgs(['--devices', 'A', '--wave', '--help']), /Tên wave/);
  assert.throws(() => parseParallelArgs(['--devices', 'A', '--wave', 'w', '--bogus']), /Cờ không hợp lệ/);
});

test('wasRetried: đếm lượt thuộc lần chạy này, bỏ lượt priorRun', () => {
  const d = tmp('qa-wr-');
  fs.mkdirSync(path.join(d, 'results'), { recursive: true });
  fs.writeFileSync(path.join(d, 'results', 'a.json'), JSON.stringify({ attempts: [{ attempt: 1, priorRun: true }, { attempt: 1 }] }));
  fs.writeFileSync(path.join(d, 'results', 'b.json'), JSON.stringify({ attempts: [{ attempt: 1 }, { attempt: 2 }] }));
  assert.equal(wasRetried(d, 'a'), false);
  assert.equal(wasRetried(d, 'b'), true);
  assert.equal(wasRetried(d, 'zzz'), false);
});

// ---------------- tham số ----------------
test('parseArgs: wave sai/--help/cờ lạ -> lỗi, không rơi vào adhoc; --help in hướng dẫn; --only danh sách', () => {
  for (const bad of [['--wave', '--help'], ['--wave'], ['--bogus'], ['-x/y'], ['--help-me']]) assert.throws(() => parseArgs(bad), /wave|Cờ|thiếu/i, bad.join(' '));
  assert.throws(() => validateWaveName('../x'));
  assert.equal(validateWaveName('T127-emulator-5558'), 'T127-emulator-5558');
  assert.equal(parseArgs(['--help']).help, true);
  const a = parseArgs(['--wave', 'T127', '--only', 'a,b', '--no-keep-awake', '--no-retry', '--retry-budget', '2']);
  assert.equal(a.wave, 'T127'); assert.equal(a.keepAwake, false); assert.equal(a.retry, false); assert.equal(a.retryBudget, 2);
  const cat = ['lesson-a', 'lesson-ab', 'review-x'].map((id) => ({ id, tags: [] }));
  assert.deepEqual(selectScenarios(cat, { ids: [], only: 'lesson-a,review-x' }).map((s) => s.id), ['lesson-a', 'review-x']); // id đúng thì không khớp chuỗi con
  assert.deepEqual(selectScenarios(cat, { ids: [], only: 'lesson' }).map((s) => s.id), ['lesson-a', 'lesson-ab']);
});

// ---------------- keep-awake ----------------
test('keepAwakeEnabled: cờ / env / nền tảng', () => {
  assert.equal(keepAwakeEnabled([], {}, 'win32'), true);
  assert.equal(keepAwakeEnabled(['--no-keep-awake'], {}, 'win32'), false);
  assert.equal(keepAwakeEnabled([], { QA_KEEP_AWAKE: '0' }, 'win32'), false);
  assert.equal(keepAwakeEnabled([], {}, 'linux'), false);
  assert.equal(startKeepAwake({ enabled: false }).active, false);
});

test('startKeepAwake: spawn PowerShell giữ thức, stop() đóng stdin -> tiến trình tự thoát', { skip: process.platform !== 'win32' }, async () => {
  const k = startKeepAwake({ enabled: true, log: () => {} });
  assert.equal(k.active, true);
  await sleep(1500);
  assert.equal(findProcesses(['SetThreadExecutionState']).length >= 1, true);
  k.stop();
  await Promise.race([k.exited, sleep(15000)]);
  assert.equal(findProcesses(['SetThreadExecutionState']).length, 0);
});
