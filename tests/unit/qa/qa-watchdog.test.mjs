// Test cơ chế kiểm soát treo (node:test; npm run qa:unit): stall watchdog, timeout động, ngân sách wave, progress.json, qa:status, watchdog máy.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { runAsync, activitySignature, lastActivityMs, defaultTimeoutFor, stallMs, STALL_MS_DEFAULT, ADB_TIMEOUT_MS } from '../../../tools/qa/env.mjs';
import { parseArgs, timeoutOf, stallMsFor, runWithRetries } from '../../../tools/qa/snap.mjs';
import { effectiveTimeout, runDynamicQueue, TIMEOUT_HARD_MAX_MS } from '../../../tools/qa/lib/schedule.mjs';
import { estimateEtaMs, resolveBudget, createBudget, createProgress, shardWatchdog, recoverDevice, formatProgressLine, formatStatusTable } from '../../../tools/qa/lib/progress.mjs';
import { parseParallelArgs } from '../../../tools/qa/parallel.mjs';
import { writeMergedReport } from '../../../tools/qa/report.mjs';
import { readProgress } from '../../../tools/qa/status.mjs';
import timingLib from '../../../tools/qa/lib/timing.cjs';

const { classifyAttempt, createRetryBudget } = timingLib;
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STATUS = path.resolve(import.meta.dirname, '..', '..', '..', 'tools', 'qa', 'status.mjs');

// ---------------- 1. stall watchdog ----------------
test('stall: lệnh giả ngừng ghi log -> phát hiện sau stallMs nhỏ, kill, stalled=true (không phải timeout)', async () => {
  const logFile = path.join(tmp('qa-stall-'), 'x.log');
  const t0 = Date.now();
  const r = await runAsync('node', ['-e', '"console.log(1);setTimeout(function(){},30000)"'], { logFile, timeoutMs: 60_000, stallMs: 800, stallPollMs: 100, heartbeatMs: 100 });
  assert.equal(r.stalled, true);
  assert.equal(r.timedOut, undefined);
  assert.equal(r.code, -1);
  assert.ok(Date.now() - t0 < 15_000, 'phải bị cắt sớm, không đợi 30s');
  assert.ok(r.idleMs >= 800);
  assert.match(fs.readFileSync(logFile, 'utf8'), /STALL: không có hoạt động/);
});

test('stall: lệnh còn ghi log đều -> KHÔNG báo stall, thoát code 0', async () => {
  const dir = tmp('qa-stall-ok-');
  const f = path.join(dir, 'w.cjs');
  fs.writeFileSync(f, 'var n=0;var t=setInterval(function(){console.log(n);if(++n===10)clearInterval(t)},150);');
  const r = await runAsync('node', [`"${f}"`], { logFile: path.join(dir, 'x.log'), timeoutMs: 60_000, stallMs: 900, stallPollMs: 100 });
  assert.equal(r.stalled, undefined);
  assert.equal(r.code, 0);
});

test('stall: hoạt động ở thư mục activityPaths (ảnh mới) cũng tính, dù stdout im lặng', async () => {
  const dir = tmp('qa-stall-dir-');
  const out = path.join(dir, 'out');
  fs.mkdirSync(out);
  const f = path.join(dir, 'w.cjs');
  fs.writeFileSync(f, `var fs=require('fs');var n=0;var t=setInterval(function(){fs.writeFileSync(${JSON.stringify(path.join(out, 'shot-'))}+n+'.png','x');if(++n===10)clearInterval(t)},150);`);
  const r = await runAsync('node', [`"${f}"`], { logFile: path.join(dir, 'x.log'), activityPaths: [out], timeoutMs: 60_000, stallMs: 900, stallPollMs: 100 });
  assert.equal(r.stalled, undefined);
  assert.equal(r.code, 0);
});

test('stallMs mặc định 180s, QA_STALL_MS ghi đè; activitySignature đổi khi có file/ghi thêm', () => {
  const old = process.env.QA_STALL_MS;
  delete process.env.QA_STALL_MS;
  assert.equal(stallMs(), STALL_MS_DEFAULT);
  assert.equal(STALL_MS_DEFAULT, 180_000);
  process.env.QA_STALL_MS = '45000';
  assert.equal(stallMs(), 45_000);
  if (old === undefined) delete process.env.QA_STALL_MS; else process.env.QA_STALL_MS = old;
  const dir = tmp('qa-sig-');
  const s0 = activitySignature([dir, path.join(dir, 'khong-co')]);
  fs.writeFileSync(path.join(dir, 'a.log'), 'x');
  const s1 = activitySignature([dir]);
  fs.appendFileSync(path.join(dir, 'a.log'), 'yy');
  const s2 = activitySignature([dir]);
  assert.notEqual(s0, s1);
  assert.notEqual(s1, s2);
  assert.ok(lastActivityMs([dir]) > 0);
});

test('classifyAttempt: stalled -> kind stall; host ngủ trong lượt -> infra (không tính stall)', () => {
  assert.equal(classifyAttempt({ flowOk: false, stalled: true, text: 'x' }).kind, 'stall');
  assert.equal(classifyAttempt({ flowOk: false, stalled: true, suspended: true, text: 'x' }).kind, 'infra');
});

test('runWithRetries: failClass stall -> thu bằng chứng + retry đúng 1 lần, lượt 2 pass thì PASS (flaky)', async () => {
  const captured = [];
  let n = 0;
  const { result } = await runWithRetries({ id: 's1' }, {
    attemptFn: async () => (++n === 1 ? { id: 's1', status: 'fail', failClass: 'stall', stalled: true, flowOk: false } : { id: 's1', status: 'pass', flowOk: true }),
    budget: createRetryBudget({ total: 10 }),
    captureFn: (s, r, k) => { captured.push([r.failClass, k]); return { dir: `evidence/${k}` }; },
    cleanFn: () => {},
    ensureFn: () => true,
  });
  assert.equal(n, 2);
  assert.deepEqual(captured, [['stall', 1]]);
  assert.equal(result.status, 'pass');
  assert.equal(result.attempts[0].failClass, 'stall');
  assert.equal(result.attempts[0].stalled, true);
});

test('runWithRetries: stall 2 lần -> FAIL stall, không retry lần 3', async () => {
  let n = 0;
  const { result } = await runWithRetries({ id: 's2' }, {
    attemptFn: async () => { n++; return { id: 's2', status: 'fail', failClass: 'stall', flowOk: false }; },
    budget: createRetryBudget({ total: 10 }), captureFn: () => ({}), cleanFn: () => {}, ensureFn: () => true,
  });
  assert.equal(n, 2);
  assert.equal(result.status, 'fail');
  assert.equal(result.failClass, 'stall');
});

// ---------------- 2. timeout động ----------------
test('effectiveTimeout: max(300s, 3 x trung vị), trần 15 phút, override thắng', () => {
  const d = new Map([['fast', 60_000], ['mid', 200_000], ['slow', 400_000]]);
  assert.deepEqual([effectiveTimeout({ id: 'fast' }, d).ms, effectiveTimeout({ id: 'fast' }, d).source], [300_000, '3x-median']);
  assert.equal(effectiveTimeout({ id: 'mid' }, d).ms, 600_000);
  assert.equal(effectiveTimeout({ id: 'slow' }, d).ms, TIMEOUT_HARD_MAX_MS);
  const est = effectiveTimeout({ id: 'lesson-x' }, d); // chưa có số đo: 3 x ước lượng loại lesson (113s)
  assert.equal(est.ms, 339_000);
  assert.equal(est.source, '3x-estimate');
  assert.deepEqual(effectiveTimeout({ id: 'mid' }, d, { overrideMs: 120_000 }), { ms: 120_000, source: 'override' });
});

test('snap: --scenario-timeout là override tường minh; mặc định dùng timeout động ghi vào kết quả', () => {
  const old = process.env.QA_SCENARIO_TIMEOUT_MIN;
  delete process.env.QA_SCENARIO_TIMEOUT_MIN;
  assert.equal(parseArgs([]).timeoutExplicit, false);
  const a = parseArgs(['--scenario-timeout', '7']);
  assert.equal(a.timeoutExplicit, true);
  assert.equal(a.scenarioTimeoutMin, 7);
  const ctx = { durations: new Map([['a', 60_000]]), timeoutOverrideMs: null };
  assert.equal(timeoutOf({ id: 'a' }, ctx).ms, 300_000);
  assert.equal(timeoutOf({ id: 'a' }, { ...ctx, timeoutOverrideMs: 420_000 }).source, 'override');
  if (old !== undefined) process.env.QA_SCENARIO_TIMEOUT_MIN = old;
});

test('session-lock (chờ 300s im lặng): sàn timeout 600s và ngưỡng stall 420s; kịch bản khác theo mặc định', () => {
  const s = { id: 'system-session-lock', flow: 'flows/system/session-lock.yaml' };
  assert.equal(timeoutOf(s, { durations: new Map(), timeoutOverrideMs: null }).ms, 600_000);
  assert.equal(timeoutOf(s, { durations: new Map(), timeoutOverrideMs: 120_000 }).ms, 120_000);
  assert.ok(stallMsFor(s) >= 420_000);
  assert.equal(stallMsFor({ id: 'lesson-a' }), stallMs());
});

// ---------------- 3. ngân sách wave ----------------
test('ETA = tổng ước lượng / số máy + pha tuần tự; ngân sách mặc định max(20p, 1,5 x ETA)', () => {
  const l = [{ id: 'lesson-a' }, { id: 'lesson-b' }, { id: 'lesson-c' }, { id: 'lesson-d' }]; // 4 x 113s
  const eta = estimateEtaMs(l, [{ id: 'lesson-z' }], new Map(), 2);
  assert.equal(eta, (4 * 113_000) / 2 + 113_000);
  assert.equal(resolveBudget({ etaMs: eta, env: undefined }).ms, 20 * 60_000);
  assert.equal(resolveBudget({ etaMs: 60 * 60_000, env: undefined }).ms, 90 * 60_000);
  assert.equal(resolveBudget({ flag: 45, etaMs: eta, env: '10' }).ms, 45 * 60_000);
  assert.equal(resolveBudget({ flag: null, etaMs: eta, env: '10' }).ms, 10 * 60_000);
  const un = resolveBudget({ flag: 0, etaMs: eta, env: '10' });
  assert.equal(un.unlimited, true);
  assert.equal(un.ms, null);
  assert.equal(parseParallelArgs(['--devices', 'A', '--wave', 'w', '--budget-min', '30']).budgetMin, 30);
  assert.equal(parseParallelArgs(['--devices', 'A', '--wave', 'w', '--budget-min', '0']).budgetMin, 0);
  assert.throws(() => parseParallelArgs(['--budget-min', 'x']), /--budget-min/);
});

test('createBudget (đồng hồ giả): hết hạn -> expired, +2 phút -> graceOver; ms=null không bao giờ hết', () => {
  let t = 0;
  const b = createBudget({ ms: 60_000, now: () => t });
  assert.equal(b.expired(), false);
  t = 60_000; assert.equal(b.expired(), true); assert.equal(b.graceOver(), false); assert.equal(b.leftMs(), 0);
  t = 60_000 + 120_000; assert.equal(b.graceOver(), true);
  const u = createBudget({ ms: null, now: () => t });
  assert.equal(u.expired(), false);
});

test('hàng đợi hết ngân sách: không bắt đầu kịch bản mới, phần còn lại ở `left`', async () => {
  let started = 0;
  let expired = false;
  const q = await runDynamicQueue(['a', 'b', 'c', 'd', 'e', 'f'], ['M1', 'M2'], async () => {
    started++;
    await sleep(20);
    if (started >= 2) expired = true;
    return {};
  }, { shouldStop: () => expired });
  assert.ok(started >= 2 && started < 6, `started=${started}`);
  assert.equal(q.left.length, 6 - started);
});

test('report: kịch bản chưa chạy (hết ngân sách) KHÔNG bao giờ là PASS; kết quả cũ được gắn nhãn CHƯA CHẠY', () => {
  const root = tmp('qa-budget-');
  const d = path.join(root, 'w-A');
  fs.mkdirSync(path.join(d, 'results'), { recursive: true });
  const mk = (id, status) => ({ id, status, flowOk: true, checks: [], snapshots: [], device: 'A', timing: { startedAt: new Date().toISOString(), totalMs: 1000, steps: {} } });
  fs.writeFileSync(path.join(d, 'results', 'ran.json'), JSON.stringify(mk('ran', 'pass')));
  fs.writeFileSync(path.join(d, 'results', 'stale.json'), JSON.stringify(mk('stale', 'pass'))); // kết quả cũ cùng tên wave
  const out = path.join(root, 'merged');
  const sum = writeMergedReport([d], out, { wave: 'w', budgetNotRun: { reason: 'HẾT NGÂN SÁCH wave (20m00s)', notRun: ['stale', 'never-ran'], interrupted: ['stale'] } });
  assert.equal(sum.notRun, 2);
  const md = fs.readFileSync(out + path.sep + 'report.md', 'utf8');
  assert.match(md, /WAVE KHÔNG HOÀN TẤT/);
  assert.match(md, /CHƯA CHẠY.*never-ran/);
  assert.match(md, /\| ran \| A \| PASS/);
  assert.match(md, /\| stale \| A \| CHƯA CHẠY lần này \(kết quả cũ: PASS\)/);
  assert.doesNotMatch(md, /\| never-ran \|/); // không có hàng, càng không PASS
  const j = JSON.parse(fs.readFileSync(path.join(out, 'summary.json'), 'utf8'));
  assert.deepEqual(j.meta.budgetNotRun.notRun, ['stale', 'never-ran']);
});

// ---------------- 4. progress.json + qa:status ----------------
test('progress.json: ghi ngay khi start/finish; đếm done/failed/pending, ETA còn lại, cờ stalled', () => {
  const dir = tmp('qa-prog-');
  let t = 1_000_000;
  const weights = new Map([['a', 100_000], ['b', 100_000], ['c', 100_000], ['d', 100_000]]);
  const p = createProgress({ wave: 'W', dir, devices: ['M1', 'M2'], ids: ['a', 'b', 'c', 'd'], weights, etaMs: 200_000, budget: createBudget({ ms: 600_000, now: () => t }), stallMs: 60_000, now: () => t });
  p.start('M1', 'a', { timeoutMs: 300_000 });
  p.start('M2', 'b', { timeoutMs: 300_000 });
  let j = JSON.parse(fs.readFileSync(path.join(dir, 'progress.json'), 'utf8'));
  assert.equal(j.running, 2);
  assert.equal(j.pending, 2);
  assert.equal(j.devices.M1.scenario, 'a');
  assert.equal(j.devices.M1.stalled, false);
  assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith('.tmp')).length, 0, 'ghi nguyên tử, không để file tạm');
  t += 30_000;
  p.finish('M1', 'a', 'pass');
  p.start('M1', 'c', { timeoutMs: 300_000 });
  p.touch('M2', t - 90_000); // M2 im lặng 90s > 60s
  p.finish('M2', 'b', 'fail');
  j = JSON.parse(fs.readFileSync(path.join(dir, 'progress.json'), 'utf8'));
  assert.equal(j.done, 2);
  assert.equal(j.failed, 1);
  assert.equal(j.pending, 1);
  assert.equal(j.budgetLeftMs, 570_000);
  assert.ok(j.etaRemainingMs > 0);
  p.start('M2', 'd', { timeoutMs: 300_000 });
  p.touch('M2', t - 90_000);
  assert.equal(p.snapshot().devices.M2.stalled, true);
  assert.match(formatProgressLine(p.snapshot()), /2\/4 xong \(FAIL 1.*M1: c.*M2: d.*STALL\?/);
  p.end({ notRunIds: ['x'] });
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'progress.json'), 'utf8')).finished, true);
});

test('qa:status: đọc progress.json và in bảng; báo lỗi rõ khi thiếu; cảnh báo file cũ', () => {
  const out = tmp('qa-status-');
  const dir = path.join(out, 'W');
  let t = Date.now();
  const p = createProgress({ wave: 'W', dir, devices: ['emulator-5556'], ids: ['a', 'b'], weights: new Map(), etaMs: 1000, now: () => t });
  p.start('emulator-5556', 'a', { timeoutMs: 300_000 });
  const r = spawnSync(process.execPath, [STATUS, 'W', '--out', out], { encoding: 'utf8', timeout: 20_000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Wave W: đang chạy/);
  assert.match(r.stdout, /emulator-5556\s+running\s+a\s/);
  assert.equal(spawnSync(process.execPath, [STATUS, 'khong-co', '--out', out], { encoding: 'utf8', timeout: 20_000 }).status, 2);
  assert.throws(() => readProgress(out, 'khong-co'), /Chưa có/);
  const table = formatStatusTable(readProgress(out, 'W'), t + 5 * 60_000);
  assert.match(table, /CẢNH BÁO: progress.json cũ/);
});

// ---------------- 5. watchdog cấp máy ----------------
test('shardWatchdog: kill khi im lặng > 2 x timeout hiệu lực; chưa tới ngưỡng thì không', () => {
  assert.equal(shardWatchdog({ idleMs: 599_000, timeoutMs: 300_000 }).kill, false);
  const w = shardWatchdog({ idleMs: 601_000, timeoutMs: 300_000 });
  assert.equal(w.kill, true);
  assert.equal(w.limitMs, 600_000);
});

test('recoverDevice: dọn driver rồi kiểm tra; còn sống -> recovered, vẫn hỏng -> dead (bỏ máy)', () => {
  const calls = [];
  assert.equal(recoverDevice('M1', { clean: (s) => calls.push(['clean', s]), ensure: (s) => { calls.push(['ensure', s]); return true; } }), 'recovered');
  assert.deepEqual(calls, [['clean', 'M1'], ['ensure', 'M1']]);
  assert.equal(recoverDevice('M2', { clean: () => { throw new Error('adb lỗi'); }, ensure: () => false }), 'dead');
});

// ---------------- 6. chống treo ngoài maestro ----------------
test('run(): mọi lệnh đều có timeout mặc định (adb 30s, maestro 120s, khác 10 phút)', () => {
  assert.equal(defaultTimeoutFor('adb'), ADB_TIMEOUT_MS);
  assert.equal(defaultTimeoutFor('maestro'), 120_000);
  assert.equal(defaultTimeoutFor('ffmpeg'), 600_000);
  assert.ok(defaultTimeoutFor('git') > 0);
});
