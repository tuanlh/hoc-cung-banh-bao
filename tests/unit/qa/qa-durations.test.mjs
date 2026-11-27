// Test đo thời lượng bài từ QA_EVT (T131/SC-013): computeLessonDurations, summarizeDurations, formatTable, parseDurationsArgs, scenarioKind slow. node:test; npm run qa:unit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLessonDurations, summarizeDurations, formatTable, normalizeEvents } from '../../../tools/qa/lib/durations.mjs';
import { parseDurationsArgs } from '../../../tools/qa/durations.mjs';
import { scenarioKind, estimateDuration, effectiveTimeout } from '../../../tools/qa/lib/schedule.mjs';

const T0 = 1_000_000;
/** Bài 3 game: G1 30s (intro 4s), chuyển 2s, G2 45s, chuyển 2s, G3 100s; lesson_end sau 1s. Có 1 chạm sai ở G2. */
function sampleEvents() {
  return [
    { e: 'nav_ready', t: T0 - 500 },
    { e: 'qa_launch', t: T0, screen: 'game' },
    { e: 'game_ready', t: T0 + 4000, gameType: 'tap-to-hear' },
    { e: 'tap_in', t: T0 + 10000 },
    { e: 'feedback', t: T0 + 10100, correct: true },
    { e: 'game_end', t: T0 + 30000, index: 0, gameType: 'tap-to-hear', stars: 1 },
    { e: 'transition_start', t: T0 + 30100, completed: 1 },
    { e: 'transition_end', t: T0 + 32100, completed: 1 },
    { e: 'game_ready', t: T0 + 35000, gameType: 'find-it' },
    { e: 'tap_in', t: T0 + 40000 },
    { e: 'feedback', t: T0 + 40100, correct: false },
    { e: 'tap_in', t: T0 + 50000 },
    { e: 'feedback', t: T0 + 50100, correct: true },
    { e: 'game_end', t: T0 + 77100, index: 1, gameType: 'find-it', stars: 2 },
    { e: 'transition_start', t: T0 + 77200, completed: 2 },
    { e: 'transition_end', t: T0 + 79200, completed: 2 },
    { e: 'game_ready', t: T0 + 80000, gameType: 'memory-match' },
    { e: 'game_end', t: T0 + 179200, index: 2, gameType: 'memory-match', stars: 3 },
    { e: 'lesson_end', t: T0 + 180200, lessonId: 'x' },
  ];
}

test('computeLessonDurations: game / chuyển / bài đúng mốc', () => {
  const d = computeLessonDurations(sampleEvents());
  assert.equal(d.complete, true);
  assert.deepEqual(d.games.map((g) => g.durMs), [30000, 45000, 100000]);
  assert.deepEqual(d.games.map((g) => g.gameType), ['tap-to-hear', 'find-it', 'memory-match']);
  assert.equal(d.games[0].introMs, 4000);
  assert.equal(d.games[0].playMs, 26000);
  assert.equal(d.games[1].taps, 2);
  assert.equal(d.games[1].wrong, 1);
  assert.deepEqual(d.transitions, [{ completed: 1, durMs: 2000 }, { completed: 2, durMs: 2000 }]);
  assert.equal(d.lessonMs, 179200);
  assert.equal(d.toCelebrationMs, 180200);
});

test('computeLessonDurations: sự kiện xáo thứ tự vẫn đúng; thiếu qa_launch dùng game_ready; bài dở dang = chưa xong', () => {
  const shuffled = [...sampleEvents()].reverse();
  assert.equal(computeLessonDurations(shuffled).lessonMs, 179200);
  const noLaunch = sampleEvents().filter((e) => e.e !== 'qa_launch');
  const d = computeLessonDurations(noLaunch);
  assert.equal(d.games[0].durMs, 26000);
  assert.ok(d.notes.some((n) => /qa_launch/.test(n)));
  const partial = sampleEvents().filter((e) => !['lesson_end'].includes(e.e) && !(e.e === 'game_end' && e.index === 2));
  const p = computeLessonDurations(partial);
  assert.equal(p.complete, false);
  assert.equal(p.games.length, 2);
  assert.equal(computeLessonDurations([]).complete, false);
});

test('normalizeEvents: nhận mảng hoặc {events}, bỏ đối tượng hỏng', () => {
  assert.equal(normalizeEvents({ events: [{ e: 'a', t: 2 }, { e: 'b' }, null, { e: 'c', t: 1 }] }).length, 2);
  assert.deepEqual(normalizeEvents([{ e: 'z', t: 5 }, { e: 'y', t: 1 }]).map((x) => x.e), ['y', 'z']);
  assert.deepEqual(normalizeEvents('rác'), []);
});

test('summarizeDurations: trung vị/tối đa, tách video, cờ >90s chỉ là ghi chú', () => {
  const a = computeLessonDurations(sampleEvents());
  const vid = sampleEvents().map((e) => (e.e === 'game_end' && e.index === 0 ? { ...e, gameType: 'video' } : e));
  const b = computeLessonDurations(vid);
  const rows = [
    { id: 'lesson-slow-a', durations: a },
    { id: 'lesson-slow-b', durations: b },
    { id: 'lesson-slow-c', durations: computeLessonDurations([{ e: 'qa_launch', t: 1 }]) },
  ];
  const s = summarizeDurations(rows);
  assert.equal(s.runs, 3);
  assert.equal(s.completeRuns, 2);
  assert.equal(s.gameAll.n, 6);
  assert.equal(s.gameNoVideo.n, 5);
  assert.equal(s.gameNoVideo.maxMs, 100000);
  assert.equal(s.gameNoVideo.medianMs, 45000);
  assert.equal(s.transition.n, 4);
  assert.equal(s.lesson.maxMs, 179200);
  assert.equal(s.overSoft.length, 2); // G3 của cả hai lượt (100s > 90s)
  assert.ok(s.overSoft.every((o) => o.index === 2));
  const t = formatTable(rows, s);
  assert.match(t, /lesson-slow-a/);
  assert.match(t, /G3 >90s/);
  assert.match(t, /chưa xong/);
  assert.match(t, /KHÔNG phải thời gian bé thật/);
  assert.equal(summarizeDurations([]).gameAll.medianMs, null);
});

test('parseDurationsArgs', () => {
  const o = parseDurationsArgs(['--wave', 'w1,w2', '--out', 'x.json', '--soft-sec', '60', 'a/qa-events.json']);
  assert.deepEqual(o.waves, ['w1', 'w2']);
  assert.equal(o.out, 'x.json');
  assert.equal(o.softSec, 60);
  assert.deepEqual(o.paths, ['a/qa-events.json']);
  assert.equal(o.prefix, 'lesson-slow-');
  assert.equal(parseDurationsArgs([]).softSec, 90);
});

test('scenarioKind/timeout: lesson-slow-* là kind slow, ước lượng 300s, timeout chạm trần 15 phút', () => {
  const s = { id: 'lesson-slow-hello', flow: 'flows/lessons/play-lesson-slow.yaml' };
  assert.equal(scenarioKind(s), 'slow');
  assert.equal(estimateDuration(s), 300_000);
  assert.equal(effectiveTimeout(s, new Map()).ms, 900_000);
  assert.equal(scenarioKind({ id: 'lesson-full-hello', flow: 'flows/lessons/hello.yaml' }), 'lesson');
  assert.equal(scenarioKind({ id: 'lesson-full-alphabet', flow: 'flows/lessons/alphabet.yaml' }), 'alphabet');
});
