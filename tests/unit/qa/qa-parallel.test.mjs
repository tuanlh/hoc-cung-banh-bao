// Test chạy song song (node:test; npm run qa:unit): shard, pickDevice, gộp report nhiều máy, kế hoạch parallel.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { choosePureDevice } from '../../../tools/qa/env.mjs';
import { parseArgs, parseShard, shardScenarios, tmpTag } from '../../../tools/qa/snap.mjs';
import { mergeWaveDirs, writeMergedReport } from '../../../tools/qa/report.mjs';
import { planParallel, isTimingSensitive, parseParallelArgs } from '../../../tools/qa/parallel.mjs';

const sc = (ids) => ids.map((id) => ({ id, type: 'snap' }));

test('parseShard: hợp lệ và lỗi', () => {
  assert.deepEqual(parseShard('2/3'), { index: 2, total: 3 });
  for (const bad of ['0/2', '3/2', 'x', '1', undefined]) assert.throws(() => parseShard(bad));
  assert.deepEqual(parseArgs(['--shard', '1/2']).shard, { index: 1, total: 2 });
});

test('shard: round-robin phủ đủ, không trùng, ổn định theo thứ tự đầu vào', () => {
  const l = sc(['d', 'a', 'c', 'b', 'e']);
  const s1 = shardScenarios(l, { index: 1, total: 2 }).map((s) => s.id);
  const s2 = shardScenarios(l, { index: 2, total: 2 }).map((s) => s.id);
  assert.deepEqual([...s1, ...s2].sort(), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(new Set([...s1, ...s2]).size, 5);
  assert.deepEqual(shardScenarios([...l].reverse(), { index: 1, total: 2 }).map((s) => s.id).sort(), [...s1].sort());
});

test('shard: có thời lượng -> cân tải, không dồn lesson-full vào một shard', () => {
  const l = sc(['lesson-full-a', 'lesson-full-b', 'lesson-full-c', 'lesson-full-d', 'review-a', 'review-b']);
  const w = { 'lesson-full-a': 270, 'lesson-full-b': 260, 'lesson-full-c': 120, 'lesson-full-d': 130, 'review-a': 60, 'review-b': 50 };
  const load = (i) => shardScenarios(l, { index: i, total: 2 }, (s) => w[s.id]).reduce((a, s) => a + w[s.id], 0);
  assert.equal(load(1) + load(2), 890);
  assert.ok(Math.abs(load(1) - load(2)) <= 60, `lệch ${load(1)} vs ${load(2)}`);
  const full1 = shardScenarios(l, { index: 1, total: 2 }, (s) => w[s.id]).filter((s) => s.id.startsWith('lesson-full')).length;
  assert.equal(full1, 2);
});

test('shard: thiếu số đo của 1 kịch bản -> dùng ước lượng theo loại (KHÔNG round-robin), vẫn phủ đủ', () => {
  const l = sc(['a', 'b', 'c']);
  const r1 = shardScenarios(l, { index: 1, total: 2 }, (s) => (s.id === 'a' ? 10 : undefined)).map((s) => s.id);
  const r2 = shardScenarios(l, { index: 2, total: 2 }, (s) => (s.id === 'a' ? 10 : undefined)).map((s) => s.id);
  assert.deepEqual([...r1, ...r2].sort(), ['a', 'b', 'c']);
  assert.deepEqual(r2, ['c']); // b,c ước lượng 90s/cái chia hai shard; a (10ms) vào shard nhẹ hơn
}); 

test('choosePureDevice: 1 máy tự chọn, ≥2 máy phải chỉ định', () => {
  assert.equal(choosePureDevice(['emulator-5556'], undefined), 'emulator-5556');
  assert.throws(() => choosePureDevice([], undefined), /rỗng/);
  assert.throws(() => choosePureDevice(['emulator-5554', 'emulator-5556'], undefined), /chưa chỉ định/);
  assert.equal(choosePureDevice(['emulator-5554', 'emulator-5556'], 'emulator-5556'), 'emulator-5556');
  assert.throws(() => choosePureDevice(['emulator-5554'], 'emulator-9999'), /không có trong/);
});

test('tmpTag: tên file tạm có serial', () => {
  assert.equal(tmpTag({ serial: 'emulator-5556' }), 'emulator-5556-');
  assert.equal(tmpTag({}), '');
});

test('planParallel: video/idle/hint chạy sau cùng, còn lại chia đều; --parallel-all tắt tách', () => {
  const l = [...sc(['x1', 'x2', 'x3', 'x4', 'tap-to-hear-idle', 'lobby-hint-arrow']), { id: 'm-video', type: 'video' }];
  assert.ok(isTimingSensitive(l[4]) && isTimingSensitive(l[5]) && isTimingSensitive(l[6]) && !isTimingSensitive(l[0]));
  const a = parseParallelArgs(['--devices', 'A,B', '--wave', 'w']);
  const p = planParallel(l, a);
  assert.deepEqual(p.shards.flatMap((s) => s.ids).sort(), ['x1', 'x2', 'x3', 'x4']);
  assert.equal(p.shards[0].ids.length, 2);
  assert.deepEqual(p.serialSnap.sort(), ['lobby-hint-arrow', 'tap-to-hear-idle']);
  assert.deepEqual(p.serialVideo, ['m-video']);
  const q = planParallel(l, parseParallelArgs(['--devices', 'A,B', '--wave', 'w', '--parallel-all']));
  assert.equal(q.shards.flatMap((s) => s.ids).length, 7);
  assert.equal(q.serialSnap.length + q.serialVideo.length, 0);
});

function mkWave(root, name, device, results, waveMs) {
  const d = path.join(root, name);
  fs.mkdirSync(path.join(d, 'results'), { recursive: true });
  for (const r of results) fs.writeFileSync(path.join(d, 'results', `${r.id}.json`), JSON.stringify(r));
  fs.writeFileSync(path.join(d, 'summary.json'), JSON.stringify({ meta: { device, waveMs } }));
  return d;
}

test('gộp report nhiều thư mục wave: đúng số kịch bản, cột máy, wall vs tích luỹ', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-par-'));
  const mk = (id, status, start, ms, extra = {}) => ({ id, status, flowOk: status !== 'fail', checks: [], snapshots: [], timing: { startedAt: new Date(start).toISOString(), totalMs: ms, steps: { maestroMs: ms } }, ...extra });
  const t = Date.UTC(2026, 0, 1);
  const d1 = mkWave(root, 'w-A', 'emulator-5556', [mk('a', 'pass', t, 100_000), mk('b', 'fail', t + 100_000, 50_000)], 150_000);
  const d2 = mkWave(root, 'w-B', 'emulator-5558', [mk('c', 'pass', t, 120_000), mk('a', 'infra-error', t, 1000)], 130_000);
  const m = mergeWaveDirs([d1, d2]);
  assert.equal(m.results.length, 3);
  assert.equal(m.results.find((r) => r.id === 'a').status, 'pass');
  assert.equal(m.results.find((r) => r.id === 'c').device, 'emulator-5558');
  assert.equal(m.waveMs, 150_000);
  const out = path.join(root, 'merged');
  const sum = writeMergedReport([d1, d2], out, { wave: 'w' });
  assert.equal(sum.total, 3);
  assert.equal(sum.fail, 1);
  const md = fs.readFileSync(path.join(out, 'report.md'), 'utf8');
  assert.match(md, /\| a \| emulator-5556 \| PASS/);
  assert.match(md, /\| c \| emulator-5558 \| PASS/);
  assert.match(md, /Thời gian tường \(wall\): 150s.*Tổng tích luỹ[^|]*: 270s/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'summary.json'), 'utf8')).results.length, 3);
  fs.rmSync(root, { recursive: true, force: true });
});
