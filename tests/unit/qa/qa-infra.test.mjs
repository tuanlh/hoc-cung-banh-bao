// Test hạ tầng QA (node:test; npm run qa:unit): timeout run()/runAsync(), infra-error không đè kết quả cũ, gộp report, --no-clear.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run, runAsync, QaTimeoutError } from '../../../tools/qa/env.mjs';
import { parseArgs, saveResult } from '../../../tools/qa/snap.mjs';
import { mergeResults, loadResults } from '../../../tools/qa/report.mjs';

const SLEEP = '"setTimeout(function(){},20000)"';

test('run(): hết thời gian -> ném QaTimeoutError kèm lệnh', () => {
  const t0 = Date.now();
  assert.throws(() => run('node', ['-e', SLEEP], { timeout: 700 }), (e) => e instanceof QaTimeoutError && /node -e/.test(e.message) && /700ms/.test(e.message));
  assert.ok(Date.now() - t0 < 15000, 'phải trả lỗi sớm, không chờ lệnh xong');
});

test('run(): throwOnTimeout=false -> trả timedOut; không timeout thì hành vi cũ', () => {
  assert.equal(run('node', ['-e', SLEEP], { timeout: 700, throwOnTimeout: false }).timedOut, true);
  const r = run('node', ['-e', '"console.log(42)"'], { timeout: 20000 });
  assert.equal(r.code, 0);
  assert.equal(r.stdout.trim(), '42');
});

test('runAsync(): hết thời gian -> timedOut, ghi lý do vào log', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-infra-'));
  const logFile = path.join(dir, 'x.log');
  const t0 = Date.now();
  const r = await runAsync('node', ['-e', SLEEP], { logFile, timeoutMs: 700 });
  assert.equal(r.timedOut, true);
  assert.equal(r.code, -1);
  assert.ok(Date.now() - t0 < 15000);
  assert.match(fs.readFileSync(logFile, 'utf8'), /Hết thời gian 700ms/);
  const ok = await runAsync('node', ['-e', '"1"'], { logFile, timeoutMs: 20000 });
  assert.equal(ok.code, 0);
  assert.equal(ok.timedOut, undefined);
});

test('saveResult: infra-error không đè results cũ (ghi vào infra/); kết quả thật thì đè', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-infra-'));
  assert.equal(saveResult(dir, { id: 'a', status: 'infra-error' }), true); // chưa có kết quả cũ
  assert.equal(saveResult(dir, { id: 'a', status: 'pass' }), true);
  assert.equal(saveResult(dir, { id: 'a', status: 'infra-error', flowError: 'device not found' }), false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'results', 'a.json'), 'utf8')).status, 'pass');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'infra', 'a.json'), 'utf8')).status, 'infra-error');
  assert.equal(saveResult(dir, { id: 'a', status: 'fail' }), true);
  assert.equal(loadResults(dir).length, 1);
});

test('mergeResults: giữ kết quả cũ không chạy lại, tách infra-error', () => {
  const disk = [{ id: 'a', status: 'pass' }, { id: 'b', status: 'fail' }, { id: 'c', status: 'pass' }];
  const { merged, infraOnly } = mergeResults(disk, [{ id: 'a', status: 'fail' }, { id: 'b', status: 'infra-error' }, { id: 'd', status: 'pass' }]);
  assert.deepEqual(merged.map((r) => `${r.id}:${r.status}`).sort(), ['a:fail', 'b:fail', 'c:pass', 'd:pass']);
  assert.deepEqual(infraOnly.map((r) => r.id), ['b']);
});

test('parseArgs: --no-clear tắt pm clear, mặc định vẫn clear; --scenario-timeout', () => {
  assert.equal(parseArgs(['--by-id', 'x']).clear, true);
  assert.equal(parseArgs(['--by-id', 'x', '--no-clear']).clear, false);
  assert.equal(parseArgs(['--by-id', 'x']).scenarioTimeoutMin, 15);
  assert.equal(parseArgs(['--scenario-timeout', '3']).scenarioTimeoutMin, 3);
});
