// Phần thuần của QA nhanh (tools/qa/fast/plan.mjs): kế hoạch phủ đủ, quyết định thao tác, nhận diện lỗi trong logcat.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { patchAppGradle, patchGradleProperties, JVM_ARGS } from '../../../tools/qa/lib/native-project.mjs';
import { buildJobs, loadLessons, logProblem, maxRemindersPerGame, nextAction, representativeLessons, selectRun } from '../../../tools/qa/fast/plan.mjs';

const repo = path.resolve(import.meta.dirname, '..', '..', '..');
const lessons = loadLessons(repo);

test('mỗi loại game trong nội dung đều có việc trên máy, kèm trọn bài, để yên và các màn chính', () => {
  const types = new Set(lessons.flatMap((l) => l.games.map((g) => g.gameType)));
  assert.ok(types.size >= 12, `chỉ thấy ${types.size} loại game`);
  const ids = new Set(buildJobs(lessons).map((j) => j.id));
  for (const t of types) assert.ok(ids.has(t === 'video' ? 'screen-video' : `play-${t}`), `thiếu việc cho ${t}`);
  for (const id of ['lesson-full', 'idle-one-reminder', 'screen-lobby', 'screen-topic', 'screen-album', 'screen-celebration', 'screen-rest', 'screen-teacher-call']) {
    assert.ok(ids.has(id), `thiếu ${id}`);
  }
});

test('mọi deep link đều bật report=1 và tắt giới hạn giờ chơi', () => {
  for (const j of buildJobs(lessons)) {
    assert.match(j.url, /^banhbao:\/\/qa\?/);
    assert.match(j.url, /[?&]report=1(&|$)/);
    assert.match(j.url, /[?&]limit=off(&|$)/);
    assert.ok(!/undefined/.test(j.url), j.url);
  }
});

test('variant đổi bài đại diện nhưng vẫn đủ loại game', () => {
  const a = representativeLessons(lessons, 0);
  const b = representativeLessons(lessons, 1);
  assert.deepEqual([...a.keys()], [...b.keys()]);
  assert.notDeepEqual([...a.values()], [...b.values()]);
});

const snap = (n) => ({ density: 2, w: 1600, h: 720, n });

test('nextAction: chạm tâm vùng đúng; lượt thử sai chạm vùng sai', () => {
  const s = snap([['target-correct', 100, 100, 200, 200], ['target-wrong-1', 400, 100, 200, 200]]);
  assert.deepEqual(nextAction(s).at, { x: 200, y: 200 });
  assert.deepEqual(nextAction(s, { wrong: true }).at, { x: 500, y: 200 });
  assert.equal(nextAction(snap([['target-correct', 1, 1, 9, 9]]), { wrong: true }), undefined);
  assert.equal(nextAction(undefined), undefined);
});

test('nextAction: có vùng thả thì kéo, thiếu vùng đúng thì chờ (không chạm bừa)', () => {
  const s = snap([['target-correct', 0, 0, 100, 100], ['target-zone-correct', 500, 300, 100, 100]]);
  const a = nextAction(s);
  assert.equal(a.type, 'drag');
  assert.deepEqual([a.from, a.to], [{ x: 50, y: 50 }, { x: 550, y: 350 }]);
  assert.equal(nextAction(snap([['target-correct', 0, 0, 100, 100], ['target-zone-wrong-2', 1, 1, 10, 10]])), undefined);
});

test('nextAction: tô chữ đổi đường dp trong bảng thành toạ độ pixel màn hình', () => {
  const s = snap([['qa-trace-board', 100, 50, 600, 600, { path: [[0, 0], [10, 20]] }], ['target-correct', 90, 40, 192, 192]]);
  const a = nextAction(s);
  assert.equal(a.type, 'trace');
  assert.deepEqual(a.points, [{ x: 100, y: 50 }, { x: 120, y: 90 }]);
});

test('logProblem: crash, ANR, lỗi JS và thiếu tài nguyên đều là lỗi; log thường thì không', () => {
  assert.match(logProblem('E/AndroidRuntime( 12): FATAL EXCEPTION: main'), /crash/);
  assert.match(logProblem('E/ActivityManager( 1): ANR in com.banhbao.hoccung'), /ANR/);
  assert.match(logProblem('E/ReactNativeJS( 12): TypeError: x is undefined'), /lỗi JS/);
  assert.match(logProblem("W/ReactNativeJS( 12): '[audio] thiếu asset:', 'vi/x'"), /thiếu/);
  assert.equal(logProblem('I/ReactNativeJS( 12): QA_EVT {"e":"ready","t":1}'), undefined);
});

test('chọn việc: không lượt nào "không kiểm gì" mà thành công', () => {
  const jobs = buildJobs(loadLessons(process.cwd()));
  const prev = (...ids) => ({ results: [{ id: 'content-build', status: 'pass' }, ...ids.map((id) => ({ id, status: 'fail' }))] });
  assert.ok(selectRun(jobs, { headlessOnly: true, deviceOnly: true }).error);
  assert.ok(selectRun(jobs, { only: 'play-khong-co' }).error);
  assert.ok(selectRun(jobs, { only: 'play-count,play-khong-co' }).error);
  assert.ok(selectRun(jobs, { only: '' }).error);
  assert.ok(selectRun(jobs, { failed: true }).error);
  assert.ok(selectRun(jobs, { failed: true, previous: prev() }).error);
  // lỗi kiểm tĩnh được chạy lại, kể cả khi gõ --device-only
  assert.deepEqual(selectRun(jobs, { deviceOnly: true, failed: true, previous: prev('jest', 'lint') }).headless, ['lint', 'jest']);
  // build hỏng nghĩa là chưa việc nào trên máy được kiểm: chạy lại hết
  assert.equal(selectRun(jobs, { failed: true, previous: prev('build-e2e', 'device-tour') }).jobs.length, jobs.length);
  const one = selectRun(jobs, { deviceOnly: true, failed: true, previous: prev('play-count') });
  assert.deepEqual([one.headless, one.jobs.map((j) => j.id), one.saveLast], [[], ['play-count'], true]);
  assert.equal(selectRun(jobs, { only: 'play-count' }).saveLast, false);
  assert.equal(selectRun(jobs, {}).jobs.length, jobs.length);
});

test('lời nhắc được đếm theo từng màn chơi, kể cả trong bài nhiều game', () => {
  const ev = (...names) => names.map((e) => ({ e }));
  assert.equal(maxRemindersPerGame(ev('game_ready', 'reminder', 'game_end', 'game_ready', 'reminder')), 1);
  assert.equal(maxRemindersPerGame(ev('game_ready', 'reminder', 'game_end', 'game_ready', 'reminder', 'reminder', 'game_end', 'game_ready')), 2);
});

test('tinh chỉnh native được áp lại sau prebuild và không nhân đôi', () => {
  const gradle = patchAppGradle('apply plugin: "x"\n\nandroid {\n    ndkVersion 1\n}\n');
  assert.match(gradle, /android \{\n    externalNativeBuild .*buildStagingDirectory file\("C:\/x"\)/);
  assert.equal(patchAppGradle(gradle), gradle);
  assert.throws(() => patchAppGradle('khong co khoi nao'));
  const props = patchGradleProperties('a=1\norg.gradle.jvmargs=-Xmx2048m\nb=2\n');
  assert.equal(props, `a=1\n${JVM_ARGS}\nb=2\n`);
  assert.ok(patchGradleProperties('a=1\n').includes(JVM_ARGS));
});

test('lượt nhiều cỡ màn: nhân việc theo cỡ, giữ việc cùng cỡ liền nhau, thêm việc xoay giữa lượt', async () => {
  const { sizeJobs, SIZE_PROFILES, SIZE_SWEEP_IDS, RESIZE_IDS, buildJobs, loadLessons } = await import('../../../tools/qa/fast/plan.mjs');
  const { PROFILES } = await import('../../../tools/qa/env.mjs');
  const base = buildJobs(loadLessons(process.cwd()), { variant: 0 });
  const all = sizeJobs(base);
  for (const id of [...SIZE_SWEEP_IDS, ...RESIZE_IDS]) assert.ok(base.some((j) => j.id === id), `thiếu việc gốc ${id}`);
  for (const p of SIZE_PROFILES) assert.ok(PROFILES[p], `thiếu cỡ ${p}`);
  assert.equal(all.length, SIZE_PROFILES.length * SIZE_SWEEP_IDS.length + RESIZE_IDS.length);
  assert.equal(new Set(all.map((j) => j.id)).size, all.length);
  const order = all.filter((j) => j.rotateTo === undefined).map((j) => j.profile);
  assert.deepEqual([...new Set(order)], SIZE_PROFILES);
  assert.equal(order.filter((p, i) => p !== order[i - 1]).length, SIZE_PROFILES.length);
  assert.ok(all.filter((j) => j.id.endsWith('@resize')).every((j) => j.profile === 'port' && j.rotateTo === 1));
  assert.deepEqual(sizeJobs(base, ['small']).filter((j) => j.rotateTo === undefined).map((j) => j.profile), SIZE_SWEEP_IDS.map(() => 'small'));
});

test('R1/R3 chấm theo dp logic của sân khấu ảo, kèm sàn 72dp vật lý', async () => {
  const { layoutViolations } = await import('../../../tools/qa/fast/device.mjs');
  const snap = (k, side) => ({ w: 3000, h: 2000, density: 2, k, n: [['target-correct', 100, 100, side, side]] });
  assert.deepEqual(layoutViolations(snap(1.6, Math.ceil(96 * 2 * 1.6))), []);
  assert.ok(layoutViolations(snap(1.6, 96 * 2)).length > 0, '96dp thật trên sân phóng 1.6 là nút quá nhỏ so với thiết kế');
  assert.deepEqual(layoutViolations(snap(0.8, Math.ceil(96 * 2 * 0.8))), []);
  assert.ok(layoutViolations(snap(0.6, Math.ceil(96 * 2 * 0.6))).some((v) => v.includes('thu quá nhỏ')));
});
