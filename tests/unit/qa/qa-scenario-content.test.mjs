// Kiểm tĩnh catalog/flow QA khớp NỘI DUNG bài học (node:test; npm run qa:unit).
// Bắt lỗi kiểu: bài đổi G1 từ tap-to-hear sang video nhưng kịch bản/flow vẫn mở tap-to-hear của bài đó
// (app im lặng bắt đầu ở game đầu bài -> flow chạm nhầm, chỉ lộ khi chạy trên máy).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadCatalog, loadLessons, scenarioGameMismatch, walk, QA_DIR } from '../../../tools/qa/lib/catalog.mjs';

const require = createRequire(import.meta.url);
const yaml = require('js-yaml');
const lessons = loadLessons();
const byId = new Map(lessons.map((l) => [l.id, l]));
const FLOWS = path.join(QA_DIR, 'flows');

/** Flow thật (bỏ _spike và file sinh tự động .run-*), kèm env mặc định ở header (tài liệu YAML đầu tiên). */
function flowFiles() {
  return walk(FLOWS, ['.yaml']).filter((f) => !f.includes(`${path.sep}_spike${path.sep}`) && !path.basename(f).startsWith('.run-'));
}
function headerEnv(file) {
  const docs = yaml.loadAll(fs.readFileSync(file, 'utf8'));
  return docs.length > 1 ? (docs[0]?.env ?? {}) : {};
}

test('scenarioGameMismatch: bắt game không nằm trong bài, cho phép video và bài không khai game', () => {
  const fake = [{ id: 'x-1', kind: 'lesson', gameTypes: ['video', 'find-it', 'memory-match'], file: '' }];
  assert.match(scenarioGameMismatch({ params: { lesson: 'x-1', game: 'tap-to-hear' } }, fake), /không nằm trong bài x-1/);
  assert.equal(scenarioGameMismatch({ params: { lesson: 'x-1', game: 'video' } }, fake), '');
  assert.equal(scenarioGameMismatch({ params: { lesson: 'x-1' } }, fake), '');
  assert.equal(scenarioGameMismatch({ params: { game: 'tap-to-hear' } }, fake), '');
});

test('mọi kịch bản có params.lesson + params.game: game thật sự nằm trong bài', () => {
  const bad = loadCatalog().map((s) => [s.id, scenarioGameMismatch(s, lessons)]).filter(([, m]) => m);
  assert.deepEqual(bad, []);
});

test('mọi flow có env mặc định lesson + game: game nằm trong bài (default sai = chạy tay/subflow chạm nhầm)', () => {
  const bad = [];
  for (const f of flowFiles()) {
    const env = headerEnv(f);
    if (!env.lesson || !env.game) continue;
    const l = byId.get(env.lesson);
    if (!l) bad.push(`${path.relative(QA_DIR, f)}: bài ${env.lesson} không tồn tại`);
    else if (!l.gameTypes.includes(env.game)) bad.push(`${path.relative(QA_DIR, f)}: game ${env.game} không nằm trong bài ${env.lesson} (${l.gameTypes.join(' > ')})`);
  }
  assert.deepEqual(bad, []);
});

test('flow lessons/* (3 game + resume): g1Id/g2Id khớp G1/G2 của bài; G1 video <=> g1Id = video-game', () => {
  const bad = [];
  for (const f of flowFiles().filter((x) => x.includes(`${path.sep}lessons${path.sep}`))) {
    const env = headerEnv(f);
    if (!env.lesson || !env.g1Id) continue;
    const l = byId.get(env.lesson);
    if (!l) { bad.push(`${path.basename(f)}: bài ${env.lesson} không tồn tại`); continue; }
    const [g1, g2] = l.gameTypes;
    const want1 = g1 === 'video' ? 'video-game' : g1;
    if (env.g1Id !== want1) bad.push(`${path.basename(f)}: g1Id=${env.g1Id}, bài ${env.lesson} có G1=${g1} (cần ${want1})`);
    if (env.g2Id && env.g2Id !== g2) bad.push(`${path.basename(f)}: g2Id=${env.g2Id}, bài ${env.lesson} có G2=${g2}`);
  }
  assert.deepEqual(bad, []);
});

test('bài có G1 video: kịch bản params.game=video dùng flow có chờ video hết (wait-video-end), không chạm tap-to-hear', () => {
  const bad = [];
  for (const s of loadCatalog()) {
    if (s.params?.game !== 'video' || s.type !== 'snap') continue;
    const text = fs.readFileSync(path.join(QA_DIR, s.flow), 'utf8');
    if (!/wait-video-end\.yaml|play-three-resume\.yaml/.test(text)) bad.push(`${s.id}: flow ${s.flow} không chờ video`);
  }
  assert.deepEqual(bad, []);
});

test('flow lesson-full của bài G1 video đi qua wait-video-end; wait-video-end có trần cứng 75000ms', () => {
  const resume = fs.readFileSync(path.join(FLOWS, '_lib', 'play-three-resume.yaml'), 'utf8');
  assert.match(resume, /wait-video-end\.yaml/);
  const wait = fs.readFileSync(path.join(FLOWS, '_lib', 'wait-video-end.yaml'), 'utf8');
  assert.match(wait, /notVisible:\s*\n\s*id: "video-game"\s*\n\s*timeout: 75000/);
  assert.doesNotMatch(wait, /repeat:/); // không vòng lặp chờ
});
