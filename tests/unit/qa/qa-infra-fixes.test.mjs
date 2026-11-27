// Sửa hạ tầng QA (lượt QA 2026-11-21): npm install C:\bb, cài APK tách khỏi expo, AVD/popup, adb connect, fail-fast. npm run qa:unit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { depNames, depsFingerprint, missingDeps, planDepsInstall, writeDepsStamp, NPM_INSTALL_ARGS } from '../../../tools/qa/lib/bb-deps.mjs';
import { installWithRetry, installSucceeded } from '../../../tools/qa/lib/install.mjs';
import { emulatorArgs, isBootCrash, waitBootCompleted, findGotIt, dismissImmersivePopup, prepareAfterBoot, startAvdWithRetry } from '../../../tools/qa/lib/avd.mjs';
import { resolveFailFast, createFailFast } from '../../../tools/qa/lib/failfast.mjs';
import { parseParallelArgs } from '../../../tools/qa/parallel.mjs';
import { applyResumeArgs, serializeArgs } from '../../../tools/qa/lib/resume.mjs';
import { healAdbServer } from '../../../tools/qa/env.mjs';

const require = createRequire(import.meta.url);
const { classifyAttempt } = require('../../../tools/qa/lib/timing.cjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'qa-infra-'));
function mkBb(deps, installed, lock = '{}') {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ dependencies: deps }));
  fs.writeFileSync(path.join(d, 'package-lock.json'), lock);
  fs.mkdirSync(path.join(d, 'node_modules'));
  for (const n of installed) fs.mkdirSync(path.join(d, 'node_modules', ...n.split('/')), { recursive: true });
  return d;
}

// ---- 1) npm install trong C:\bb ----
test('bb-deps: thiếu expo-camera trong node_modules -> cần npm install (lỗi gốc build #1)', () => {
  const d = mkBb({ expo: '1', 'expo-camera': '1', '@scope/x': '1' }, ['expo', '@scope/x']);
  assert.deepEqual(missingDeps(d), ['expo-camera']);
  const p = planDepsInstall(d);
  assert.equal(p.need, true);
  assert.match(p.reason, /expo-camera/);
});

test('bb-deps: đủ gói nhưng chưa có dấu -> cài; ghi dấu rồi -> bỏ qua; package-lock đổi -> cài lại', () => {
  const d = mkBb({ a: '1' }, ['a'], 'v1');
  assert.equal(planDepsInstall(d).need, true);
  writeDepsStamp(d, planDepsInstall(d).fingerprint);
  assert.equal(planDepsInstall(d).need, false);
  fs.writeFileSync(path.join(d, 'package-lock.json'), 'v2');
  const p = planDepsInstall(d);
  assert.equal(p.need, true);
  assert.match(p.reason, /đổi/);
});

test('bb-deps: chưa có node_modules -> cài; depNames gộp dev; lệnh npm an toàn', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'package.json'), '{"dependencies":{"a":"1"}}');
  assert.equal(planDepsInstall(d).need, true);
  assert.deepEqual(depNames({ dependencies: { a: 1 }, devDependencies: { b: 1, a: 1 } }).sort(), ['a', 'b']);
  assert.notEqual(depsFingerprint(d), '');
  assert.ok(NPM_INSTALL_ARGS.includes('--no-save') && NPM_INSTALL_ARGS.includes('--ignore-scripts'));
});

// ---- 2) cài APK tách khỏi expo ----
test('installWithRetry: timeout lượt 1 -> heal -> lượt 2 thành công', () => {
  const calls = [];
  const rs = [{ code: -1, timedOut: true, stdout: '', stderr: '' }, { code: 0, stdout: 'Performing Streamed Install\nSuccess\n', stderr: '' }];
  const out = installWithRetry({
    serial: 'S', apk: 'a.apk', runner: (c, a, o) => { calls.push([c, a, o]); return rs.shift(); }, heal: () => { calls.push('heal'); return true; }, prepare: () => calls.push('prep'),
  });
  assert.equal(out.ok, true);
  assert.equal(out.attempts, 2);
  assert.deepEqual(calls.filter((c) => typeof c === 'string'), ['prep', 'heal', 'prep']);
  assert.deepEqual(calls[1][1], ['-s', 'S', 'install', '-r', 'a.apk']);
  assert.equal(calls[1][2].timeout, 120_000);
});

test('installWithRetry: hết lượt -> ok=false kèm lỗi; installSucceeded cần Success', () => {
  const out = installWithRetry({ serial: 'S', apk: 'a', runner: () => ({ code: 1, stdout: 'Failure [INSTALL_FAILED]', stderr: '' }), attempts: 2 });
  assert.equal(out.ok, false);
  assert.match(out.lastError, /INSTALL_FAILED/);
  assert.equal(installSucceeded({ code: 0, stdout: 'x' }), false);
  assert.equal(installSucceeded({ code: 0, stdout: 'Success' }), true);
});

// ---- 3) AVD + popup ----
test('emulatorArgs: -no-snapshot-load lần 1, -no-snapshot lần 2, port', () => {
  assert.deepEqual(emulatorArgs('QA_B', { port: 5556 }), ['-avd', 'QA_B', '-no-snapshot-load', '-no-boot-anim', '-port', '5556']);
  assert.ok(emulatorArgs('QA_B', { attempt: 2 }).includes('-no-snapshot'));
  assert.throws(() => emulatorArgs(''));
  assert.equal(isBootCrash('emu-crash opengl32sw'), true);
  assert.equal(isBootCrash('boot ok'), false);
});

test('findGotIt: lấy tâm nút Got it từ uiautomator XML; không có -> null', () => {
  const xml = '<hierarchy><node text="Viewing full screen" bounds="[0,0][10,10]"/><node text="Got it" class="Button" bounds="[1800,700][2200,800]"/></hierarchy>';
  assert.deepEqual(findGotIt(xml), { x: 2000, y: 750 });
  assert.equal(findGotIt('<hierarchy><node text="OK" bounds="[0,0][1,1]"/></hierarchy>'), null);
});

test('dismissImmersivePopup: tap khi có Got it; không tap khi không có; lỗi không throw', () => {
  const run1 = (xml) => { const c = []; return { c, f: (cmd, args) => { c.push(args.join(' ')); return { code: 0, stdout: args.includes('cat') ? xml : '' }; } }; };
  const a = run1('<node text="Got it" bounds="[0,0][100,50]"/>');
  assert.equal(dismissImmersivePopup('S', a.f), 'dismissed');
  assert.ok(a.c.some((x) => /input tap 50 25/.test(x)));
  const b = run1('<node text="x" bounds="[0,0][1,1]"/>');
  assert.equal(dismissImmersivePopup('S', b.f), 'none');
  assert.ok(!b.c.some((x) => /input tap/.test(x)));
  assert.equal(dismissImmersivePopup('S', () => { throw new Error('adb'); }), 'error');
});

test('prepareAfterBoot: đặt setting TRƯỚC rồi mới dọn popup', () => {
  const order = [];
  const r = prepareAfterBoot('S', { prepare: () => { order.push('setting'); return true; }, runner: (c, a) => { order.push(a.includes('dump') ? 'dump' : 'other'); return { code: 0, stdout: '' }; } });
  assert.equal(order[0], 'setting');
  assert.ok(order.includes('dump'));
  assert.equal(r.settingSet, true);
});

test('waitBootCompleted: poll tới khi =1; hết trần -> ok=false', async () => {
  let n = 0;
  const ok = await waitBootCompleted('S', { runner: () => ({ code: 0, stdout: ++n >= 3 ? '1\n' : '' }), sleep: async () => {}, pollMs: 1 });
  assert.equal(ok.ok, true);
  assert.equal(n, 3);
  let t = 0;
  const bad = await waitBootCompleted('S', { runner: () => ({ code: 0, stdout: '0' }), sleep: async () => {}, timeoutMs: 100, now: () => (t += 60) });
  assert.equal(bad.ok, false);
});

test('startAvdWithRetry: lần 1 crash boot -> lần 2 -no-snapshot thành công, prepare gọi sau boot', async () => {
  const seen = [];
  let prepared = 0;
  const res = await startAvdWithRetry({
    avd: 'QA_B', port: 5556,
    spawnFn: (args) => { seen.push(args); const first = seen.length === 1; return { serial: 'emulator-5556', exited: first ? Promise.resolve({ code: 1, log: 'opengl32sw crash' }) : new Promise(() => {}), kill: () => {} }; },
    waitBoot: () => (seen.length === 1 ? new Promise(() => {}) : Promise.resolve({ ok: true })),
    prepare: () => { prepared++; },
  });
  assert.equal(res.ok, true);
  assert.equal(res.attempt, 2);
  assert.ok(seen[0].includes('-no-snapshot-load'));
  assert.ok(seen[1].includes('-no-snapshot'));
  assert.equal(prepared, 1);
});

// ---- 4) maestro không nối được adb server ----
test('classifyAttempt: "Connection timed out: connect"/byId -> infra maestro-adb-connect (không phải lỗi flow)', () => {
  const text = 'java.net.ConnectException: Connection timed out: connect\n at dadb.adbserver.AdbServer.listDadbs\n at maestro.cli.session.AndroidDeviceConnection$Companion.byId(AndroidDeviceConnection.kt:419)';
  const c = classifyAttempt({ flowOk: false, text });
  assert.equal(c.kind, 'infra');
  assert.equal(c.reason, 'maestro-adb-connect');
  assert.equal(classifyAttempt({ flowOk: false, text: 'assertion failed' }).kind, 'fail');
});

test('healAdbServer: adb đáp -> không kill-server; adb treo -> kill + start', () => {
  const seen = [];
  const mk = (devicesTimedOut) => (c, a) => { seen.push(a.join(' ')); return a[0] === 'devices' ? { code: devicesTimedOut ? -1 : 0, timedOut: devicesTimedOut } : { code: 0, timedOut: false }; };
  assert.equal(healAdbServer('S', mk(false)), true);
  assert.ok(!seen.some((x) => x === 'kill-server'));
  seen.length = 0;
  assert.equal(healAdbServer('S', mk(true)), true);
  assert.ok(seen.includes('kill-server') && seen.includes('start-server'));
});

// ---- 5) fail-fast ----
test('resolveFailFast: mặc định bật khi > 4 kịch bản; cờ rõ ràng thắng', () => {
  assert.equal(resolveFailFast(null, 5), true);
  assert.equal(resolveFailFast(null, 4), false);
  assert.equal(resolveFailFast(false, 20), false);
  assert.equal(resolveFailFast(true, 1), true);
});

test('createFailFast: FAIL/infra/stall kích hoạt; PASS/review không; chỉ lần đầu; tắt thì không bao giờ', () => {
  const f = createFailFast({ enabled: true });
  assert.equal(f.record('pass', { id: 'a' }), false);
  assert.equal(f.record('review', { id: 'a' }), false);
  assert.equal(f.tripped, false);
  assert.equal(f.record('infra-error', { id: 'b', serial: 'S' }), true);
  assert.equal(f.record('fail', { id: 'c' }), false);
  assert.equal(f.tripped, true);
  assert.equal(f.trigger.id, 'b');
  const off = createFailFast({ enabled: false });
  assert.equal(off.record('fail', { id: 'x' }), false);
  assert.equal(off.tripped, false);
});

test('parseParallelArgs: --fail-fast / --no-fail-fast; lưu và kế thừa qua --resume', () => {
  assert.equal(parseParallelArgs(['--devices', 'A']).failFast, null);
  assert.equal(parseParallelArgs(['--fail-fast']).failFast, true);
  const off = parseParallelArgs(['--no-fail-fast']);
  assert.equal(off.failFast, false);
  assert.ok(off.explicit.has('failFast'));
  const saved = serializeArgs({ ...parseParallelArgs(['--devices', 'A', '--no-fail-fast']), wave: 'w' });
  assert.equal(saved.failFast, false);
  const resumed = applyResumeArgs(parseParallelArgs(['--resume', '--wave', 'w']), saved);
  assert.equal(resumed.failFast, false);
  assert.equal(applyResumeArgs(parseParallelArgs(['--resume', '--fail-fast']), saved).failFast, true);
});
