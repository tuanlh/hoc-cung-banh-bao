// Kế hoạch lượt QA nhanh trên máy: danh sách việc + phần thuần (chọn bài, quyết định thao tác, chấm kết quả). Không I/O thiết bị.
import fs from 'node:fs';
import path from 'node:path';

/** Đọc bài học từ content/lessons theo thứ tự chủ đề/bài (đủ cho việc chọn bài đại diện). */
export function loadLessons(repo) {
  const root = path.join(repo, 'content', 'lessons');
  const out = [];
  for (const topic of fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
    for (const f of fs.readdirSync(path.join(root, topic)).filter((f) => f.endsWith('.json')).sort()) {
      const l = JSON.parse(fs.readFileSync(path.join(root, topic, f), 'utf8'));
      if (Array.isArray(l.games)) out.push(l);
    }
  }
  return out.sort((a, b) => a.topicId.localeCompare(b.topicId) || a.order - b.order);
}

/** Mỗi loại game một bài đại diện. `variant` > 0 đổi sang bài khác (xoay vòng phủ nội dung giữa các lượt). */
export function representativeLessons(lessons, variant = 0) {
  const byType = new Map();
  for (const l of lessons) {
    for (const g of l.games) {
      const list = byType.get(g.gameType) ?? [];
      if (!list.includes(l.id)) list.push(l.id);
      byType.set(g.gameType, list);
    }
  }
  return new Map([...byType].sort(([a], [b]) => a.localeCompare(b)).map(([t, ids]) => [t, ids[variant % ids.length]]));
}

const url = (params) => `banhbao://qa?${Object.entries({ anim: 'off', limit: 'off', report: 1, seed: 7, ...params }).map(([k, v]) => `${k}=${v}`).join('&')}`;

/**
 * Danh sách việc. kind:
 *   play   chơi hết một game bằng chạm/kéo thật (tới game_end của game đó)
 *   lesson chơi trọn bài 3 game tới lesson_end
 *   screen mở màn, chờ sẵn sàng, chụp ảnh
 *   idle   để yên: đúng 1 lời nhắc, không tự làm hộ
 */
export function buildJobs(lessons, { variant = 0 } = {}) {
  const reps = representativeLessons(lessons, variant);
  const jobs = [];
  for (const [type, lesson] of reps) {
    if (type === 'video') {
      jobs.push({ id: 'screen-video', kind: 'screen', ready: { e: 'game_ready', gameType: 'video' }, settleMs: 2500, url: url({ screen: 'game', lesson, game: type }), est: 8 });
    } else {
      jobs.push({ id: `play-${type}`, kind: 'play', gameType: type, url: url({ screen: 'game', lesson, game: type }), est: 25 });
    }
  }
  const full = lessons.find((l) => l.games.length === 3 && l.games.every((g) => !['video', 'trace-letter'].includes(g.gameType)));
  if (full) jobs.push({ id: 'lesson-full', kind: 'lesson', url: url({ screen: 'lesson', lesson: full.id, progress: 'empty' }), est: 60 });
  const idle = reps.get('find-it');
  if (idle) jobs.push({ id: 'idle-one-reminder', kind: 'idle', gameType: 'find-it', waitMs: 9000, url: url({ screen: 'game', lesson: idle, game: 'find-it', time: 5 }), est: 15 });
  const screen = (id, params, marker = params.screen, settleMs = 800) => jobs.push({ id: `screen-${id}`, kind: 'screen', ready: { e: 'ready', screen: marker }, settleMs, url: url(params), est: 7 });
  const first = lessons[0];
  screen('lobby', { screen: 'lobby', progress: 'mid' });
  screen('lobby-trophy', { screen: 'lobby', progress: 'trophy-3' });
  screen('topic', { screen: 'topic', topic: first.topicId, progress: 'mid' });
  screen('album', { screen: 'album', progress: 'all-done' });
  screen('celebration', { screen: 'celebration', lesson: first.id, progress: 'mid' });
  screen('rest', { screen: 'rest' });
  screen('teacher-call', { screen: 'teacher-call', topic: first.topicId, camera: 'off', assets: 'stub' });
  // Việc dài chạy trước để ba máy kết thúc gần nhau.
  return jobs.sort((a, b) => b.est - a.est || a.id.localeCompare(b.id));
}

/** Lượt nhiều cỡ màn (`--sizes`): các việc nhạy với bố cục/toạ độ chạm, chạy lại ở từng cỡ. */
export const SIZE_PROFILES = ['small', 'tab10', 'tab43', 'fold', 'port'];
export const SIZE_SWEEP_IDS = [
  'play-jigsaw', 'play-fishing', 'play-sort-baskets', 'play-connect-dots', 'play-trace-letter', 'play-drag-match', 'play-drive-path',
  'play-catch-gift', 'play-memory-match', 'screen-lobby', 'screen-topic', 'screen-celebration', 'screen-video', 'screen-teacher-call',
];
/** Đổi cỡ giữa lượt: bắt đầu ở tablet dọc, xoay ngang sau thao tác đúng đầu tiên app đã nhận rồi chơi tiếp tới hết. */
export const RESIZE_IDS = ['play-jigsaw', 'play-sort-baskets', 'play-drag-match', 'play-trace-letter'];
export const RESIZE_PROFILE = 'port';

/** Nhân việc theo cỡ màn: `<id>@<profile>`; thêm các việc đổi cỡ giữa lượt `<id>@resize`. Việc cùng cỡ nằm liền nhau. */
export function sizeJobs(jobs, profiles = SIZE_PROFILES) {
  const pick = (ids) => ids.map((id) => jobs.find((j) => j.id === id)).filter(Boolean);
  const sweep = profiles.flatMap((profile) => pick(SIZE_SWEEP_IDS).map((j) => ({ ...j, id: `${j.id}@${profile}`, profile })));
  const resize = pick(RESIZE_IDS).map((j) => ({ ...j, id: `${j.id}@resize`, profile: RESIZE_PROFILE, rotateTo: 1, est: j.est + 10 }));
  return [...sweep, ...resize];
}

/** Các bước kiểm tĩnh (lớp không cần máy). `content-build` luôn chạy. */
export const HEADLESS_IDS = ['typecheck', 'lint', 'jest', 'content', 'qa-unit'];
/** Lỗi hạ tầng của lớp máy: chưa việc nào được kiểm, `--failed` phải chạy lại toàn bộ việc trên máy. */
const DEVICE_INFRA_IDS = ['build-e2e', 'device-tour'];

/**
 * Chọn việc cho lượt chạy theo cờ. Trả {headless: id[], jobs, saveLast} hoặc {error}.
 * Quy tắc: không bao giờ để một lượt "không kiểm gì" thành PASS; chạy một phần (--only) không ghi đè danh sách FAIL.
 */
export function selectRun(allJobs, { headlessOnly = false, deviceOnly = false, only, failed = false, previous } = {}) {
  if (headlessOnly && deviceOnly) return { error: '--headless và --device-only loại trừ nhau: không còn gì để chạy' };
  let headless = deviceOnly ? [] : [...HEADLESS_IDS];
  let jobs = headlessOnly ? [] : allJobs;
  if (failed) {
    if (!previous) return { error: 'chưa có lượt trước (.qa-out/fast/last.json) để --failed' };
    const bad = new Set(previous.results.filter((r) => r.status === 'fail').map((r) => r.id));
    if (!bad.size) return { error: 'lượt trước không có việc FAIL: bỏ --failed để chạy đầy đủ' };
    // Chạy lại đúng thứ đã FAIL, kể cả bước kiểm tĩnh (dù gõ --device-only, như hướng dẫn "chạy lại phần lỗi").
    headless = HEADLESS_IDS.filter((id) => bad.has(id) || bad.has('content-build'));
    const all = bad.has('content-build') || DEVICE_INFRA_IDS.some((id) => bad.has(id));
    jobs = headlessOnly ? [] : all ? allJobs : allJobs.filter((j) => bad.has(j.id));
  }
  if (only !== undefined) {
    if (headlessOnly) return { error: '--only chỉ chọn việc trên máy, không dùng cùng --headless' };
    const ids = String(only).split(',').filter(Boolean);
    const known = new Set(allJobs.map((j) => j.id));
    const unknown = ids.filter((id) => !known.has(id));
    if (!ids.length || unknown.length) return { error: `--only: không có việc "${unknown.join(', ')}". Có: ${[...known].join(', ')}` };
    jobs = jobs.filter((j) => ids.includes(j.id));
    if (!jobs.length) return { error: '--only không chọn được việc nào (các việc này không nằm trong danh sách FAIL)' };
  }
  if (!headless.length && !jobs.length) return { error: 'không có việc nào để chạy' };
  return { headless, jobs, saveLast: !headlessOnly && only === undefined };
}

/** Số lời nhắc nhiều nhất trong MỘT màn chơi (mỗi màn bắt đầu ở `game_ready`), dùng được cả cho bài nhiều game. */
export function maxRemindersPerGame(events) {
  let max = 0;
  let count = 0;
  for (const e of events) {
    if (e.e === 'game_ready') count = 0;
    else if (e.e === 'reminder') max = Math.max(max, ++count);
  }
  return max;
}

export const centerOf = ([, x, y, w, h]) => ({ x: Math.round(x + w / 2), y: Math.round(y + h / 2) });

/**
 * Từ ảnh chụp vùng chạm (sự kiện `targets`) suy ra thao tác kế tiếp.
 * Trả {type:'tap'|'drag'|'trace', ...,key} hoặc undefined nếu chưa có gì để làm.
 */
export function nextAction(snap, { wrong = false } = {}) {
  if (!snap) return undefined;
  const find = (re) => snap.n.find((r) => re.test(r[0]));
  const trace = find(/^qa-trace-board$/);
  if (trace) {
    if (wrong) return undefined;
    const [, x, y, , , data] = trace;
    const unit = snap.density * (snap.k ?? 1); // đường tô khai bằng dp logic của sân khấu ảo
    const points = (data?.path ?? []).map(([px, py]) => ({ x: Math.round(x + px * unit), y: Math.round(y + py * unit) }));
    return points.length ? { type: 'trace', points, key: JSON.stringify(points) } : undefined;
  }
  const source = find(/^target-correct$/);
  const zone = find(wrong ? /^target-zone-wrong-\d+$/ : /^target-zone-correct$/);
  const draggable = !!find(/^target-zone-/);
  if (draggable) {
    if (!source || !zone) return undefined;
    return { type: 'drag', from: centerOf(source), to: centerOf(zone), key: JSON.stringify([source, zone]) };
  }
  const t = wrong ? find(/^target-wrong-\d+$/) : source;
  return t ? { type: 'tap', at: centerOf(t), key: JSON.stringify(t) } : undefined;
}

/** Dòng log JS báo thiếu tài nguyên: app không crash nhưng đây là lỗi nội dung. */
export const BAD_LOG = /\[audio\] thiếu asset|\[content\] thiếu ảnh|\[teacher-call\] Không tìm thấy/;
export const CRASH_LOG = /FATAL EXCEPTION|Fatal signal \d+|ANR in com\.banhbao\.hoccung/;

/** Phân loại một dòng `logcat -v brief`: lỗi cần fail hay không. */
export function logProblem(line) {
  if (CRASH_LOG.test(line)) return `crash/ANR: ${line.trim()}`;
  if (/^E\/ReactNativeJS/.test(line)) return `lỗi JS: ${line.replace(/^E\/ReactNativeJS\(\s*\d+\):\s*/, '').trim()}`;
  if (BAD_LOG.test(line)) return `thiếu tài nguyên: ${line.trim()}`;
  return undefined;
}
