// Đọc catalog kịch bản + thông tin dự án dùng chung (validate, coverage, snap).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const yaml = require('js-yaml');

export const REPO = path.resolve(import.meta.dirname, '..', '..', '..');
export const QA_DIR = path.join(REPO, 'tests', 'qa');
export const CATALOG = path.join(QA_DIR, 'scenarios.yaml');

export const QA_PROGRESS = ['empty', 'mid', 'all-done', 'trophy-3', 'review-done'];
export const QA_SCREENS = ['lobby', 'lesson', 'game', 'review', 'transition', 'celebration', 'rest', 'gallery', 'teacher-call'];

export function loadYaml(file) {
  return yaml.load(fs.readFileSync(file, 'utf8'));
}

export function loadCatalog() {
  const doc = loadYaml(CATALOG);
  if (!Array.isArray(doc?.scenarios)) throw new Error('scenarios.yaml: thiếu mảng "scenarios"');
  return doc.scenarios;
}

/** Hash git gần nhất của catalog (ghi vào report). */
export function catalogHash() {
  const r = spawnSync('git', ['log', '-1', '--format=%h', '--', 'tests/qa/scenarios.yaml'], { cwd: REPO, encoding: 'utf8', timeout: 30_000 });
  const dirty = (spawnSync('git', ['status', '--porcelain', '--', 'tests/qa/scenarios.yaml'], { cwd: REPO, encoding: 'utf8', timeout: 30_000 }).stdout || '').trim();
  return ((r.stdout || '').trim() || 'untracked') + (dirty ? '+dirty' : '');
}

/** gameType đã đăng ký: các import './<game>' trong src/games/index.ts (trừ engine). */
export function registeredGameTypes() {
  const src = fs.readFileSync(path.join(REPO, 'src', 'games', 'index.ts'), 'utf8');
  return [...src.matchAll(/from\s+['"]\.\/([a-z0-9-]+)['"]|import\s+['"]\.\/([a-z0-9-]+)['"]/g)]
    .map((m) => m[1] || m[2])
    .filter((n) => n && n !== 'engine');
}

/** Duyệt đệ quy lấy file theo đuôi. */
export function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, exts, out);
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}

/** Kịch bản có game count (params.game === 'count' hoặc bài học params.lesson có game count) -> ngưỡng nhãn R5 là 10. */
export function scenarioHasCountGame(s, lessons = loadLessons()) {
  if (s?.params?.game === 'count') return true;
  const l = s?.params?.lesson && lessons.find((x) => x.id === s.params.lesson);
  return !!l && l.gameTypes.includes('count');
}

/** Bài học: [{id, kind:'lesson'|'review', gameTypes:[...], file}] đọc từ content/lessons (legacy gameType hoặc games[]). */
export function loadLessons() {
  const files = walk(path.join(REPO, 'content', 'lessons'), ['.json']);
  return files.map((file) => {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    const types = j.games ? j.games.map((g) => g.type ?? g.gameType) : [j.gameType];
    return { id: j.id ?? path.basename(file, '.json'), kind: j.kind ?? 'lesson', gameTypes: types.filter(Boolean), file };
  });
}

/**
 * Kịch bản có params.lesson + params.game mà game đó KHÔNG nằm trong games[] của bài -> chuỗi lỗi (rỗng = hợp lệ).
 * Lý do: app (LessonPlayer) im lặng bắt đầu ở game đầu bài khi qaRuntime.game không có trong bài, nên flow chạm nhầm game
 * (vd tap-to-hear trên bài mà G1 đã đổi thành video) và chỉ lộ ra khi chạy trên máy. Game `video` là game thật, được phép khai nếu bài có.
 */
export function scenarioGameMismatch(s, lessons = loadLessons()) {
  const p = s?.params ?? {};
  if (p.lesson === undefined || p.game === undefined) return '';
  const l = lessons.find((x) => x.id === p.lesson);
  if (!l) return ''; // bài không tồn tại: validator báo riêng
  if (l.gameTypes.includes(p.game)) return '';
  return `params.game=${p.game} không nằm trong bài ${p.lesson} (games: ${l.gameTypes.join(' > ')}); app sẽ bắt đầu ở game đầu bài`;
}

// ---- Kỳ vọng mục tiêu (tri-state PASS / N/A / FAIL cho R2, R3, R5, R7) ----
export const TARGET_RS = ['R2', 'R3', 'R5', 'R7'];
export const EXPECT_VALUES = ['some', 'none'];
/** Màn có vùng chạm/nhãn/chữ đo được -> mặc định 'some'; còn lại 'none'. */
const SCREENS_SOME = ['game', 'lesson', 'lobby', 'review'];
const SCREENS_NONE = ['transition', 'celebration', 'rest', 'gallery', 'teacher-call'];

/** Màn của kịch bản: params.screen, nếu thiếu mà có params.game/lesson thì 'game'; không suy ra được -> null. */
function scenarioScreen(s) {
  const p = s?.params ?? {};
  if (p.screen) return p.screen;
  if (p.game || p.lesson) return 'game';
  return null;
}

/**
 * Kỳ vọng của kịch bản: { R2, R3, R5, R7 } mỗi giá trị 'some' | 'none'.
 * Mặc định theo màn (game/lesson/lobby/review: some; celebration/rest/gallery/transition: none);
 * `expect: { targets: some|none, R7: none }` ghi đè chung (targets) và riêng từng R.
 * Trả null nếu không suy ra được (màn lạ, không khai `expect.targets`).
 */
export function expectTargets(s) {
  const e = s?.expect ?? {};
  let base = e.targets;
  if (base === undefined) {
    const sc = scenarioScreen(s);
    base = SCREENS_SOME.includes(sc) ? 'some' : SCREENS_NONE.includes(sc) ? 'none' : undefined;
  }
  const out = {};
  for (const r of TARGET_RS) {
    out[r] = e[r] ?? base;
    if (out[r] === undefined) return null;
  }
  return out;
}

/** R12 có đòi lesson_end không: mặc định có; `expect: { lessonEnd: none }` nới (kịch bản *-wrong không hoàn thành bài). */
export function expectLessonEnd(s) {
  return s?.expect?.lessonEnd !== 'none';
}

/** Lỗi định dạng `expect` + kỳ vọng không suy ra được (trả mảng chuỗi lỗi; rỗng = hợp lệ). */
export function validateExpect(s) {
  const errs = [];
  const e = s?.expect;
  if (e !== undefined) {
    if (typeof e !== 'object' || e === null || Array.isArray(e)) return ['expect phải là object'];
    for (const [k, v] of Object.entries(e)) {
      if (k !== 'targets' && k !== 'lessonEnd' && !TARGET_RS.includes(k)) errs.push(`expect.${k} không hợp lệ (targets | lessonEnd | ${TARGET_RS})`);
      else if (!EXPECT_VALUES.includes(v)) errs.push(`expect.${k} ∈ ${EXPECT_VALUES}`);
    }
  }
  const usesTarget = Array.isArray(s?.rubric) && s.rubric.some((r) => TARGET_RS.includes(r));
  if (!errs.length && usesTarget && expectTargets(s) === null) {
    errs.push('rubric có R2/R3/R5/R7 nhưng không suy ra được expect từ params.screen: khai `expect: { targets: some|none }`');
  }
  return errs;
}
