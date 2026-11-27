// Hồi quy: pha tuần tự (snap *-idle trên máy chuẩn) ghi kết quả vào `<wave>-<serial>-serial/results/`; lỗi cũ tra nhầm `<wave>-<serial>/`
// nên mọi kịch bản idle PASS bị ghi infra giả ("pha tuần tự không có kết quả mới") và checkpoint dừng oan. Chỉ dùng dữ liệu giả trong thư mục tạm.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readScenarioStatus, isFreshResult } from '../../../tools/qa/parallel.mjs';
import { knownSourceDirs, loadPrior, planResume } from '../../../tools/qa/lib/resume.mjs';

const SERIAL = 'emulator-5556';
const WAVE = 'w1';

function fakeOut() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-serialphase-'));
  const serialDir = path.join(out, `${WAVE}-${SERIAL}-serial`);
  fs.mkdirSync(path.join(serialDir, 'results'), { recursive: true });
  fs.writeFileSync(path.join(serialDir, 'results', 'tap-to-hear-idle.json'), JSON.stringify({ id: 'tap-to-hear-idle', status: 'pass', timing: { startedAt: new Date().toISOString(), totalMs: 1000 } }));
  return { out, serialDir, parDir: path.join(out, `${WAVE}-${SERIAL}`) };
}

test('pha tuần tự: kết quả fresh ở thư mục -serial được nhận (status pass)', () => {
  const { serialDir } = fakeOut();
  assert.equal(isFreshResult(serialDir, 'tap-to-hear-idle', Date.now() - 60_000), true);
  assert.equal(readScenarioStatus(serialDir, 'tap-to-hear-idle'), 'pass');
  assert.equal(isFreshResult(serialDir, 'tap-to-hear-idle', Date.now() + 60_000), false, 'mtime cũ hơn t0 -> không fresh');
  assert.equal(readScenarioStatus(serialDir, 'khong-co'), 'no-result');
});

test('chứng minh lỗi cũ: thư mục không hậu tố không có kết quả -> false / no-result', () => {
  const { parDir } = fakeOut();
  assert.equal(isFreshResult(parDir, 'tap-to-hear-idle', Date.now() - 60_000), false);
  assert.equal(readScenarioStatus(parDir, 'tap-to-hear-idle'), 'no-result');
});

test('readScenarioStatus đọc infra/ khi không có results/', () => {
  const { serialDir } = fakeOut();
  fs.mkdirSync(path.join(serialDir, 'infra'), { recursive: true });
  fs.writeFileSync(path.join(serialDir, 'infra', 'x-idle.json'), JSON.stringify({ id: 'x-idle', status: 'infra-error' }));
  assert.equal(readScenarioStatus(serialDir, 'x-idle'), 'infra-error');
});

test('resume: PASS nằm ở <wave>-<serial>-serial được nguồn gộp nhận và GIỮ (không chạy lại)', () => {
  const { out } = fakeOut();
  const dirs = knownSourceDirs({ out, wave: WAVE, devices: [SERIAL] });
  assert.equal(dirs.length, 1);
  assert.ok(dirs[0].endsWith(`${WAVE}-${SERIAL}-serial`));
  const prior = loadPrior(dirs, path.join(out, WAVE));
  const plan = planResume({ list: ['tap-to-hear-idle', 'shadow-match-video'], prior: prior.byId });
  assert.deepEqual(plan.keep, ['tap-to-hear-idle']);
  assert.deepEqual(plan.toRun, ['shadow-match-video']);
});
