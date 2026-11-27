// Validator cho tests/qa/scenarios.yaml (T157/T144). Chạy: node tools/qa/validate-scenarios.mjs
import fs from 'node:fs';
import path from 'node:path';
import { loadCatalog, QA_DIR, QA_PROGRESS, QA_SCREENS, loadLessons, registeredGameTypes, scenarioGameMismatch, validateExpect } from './lib/catalog.mjs';

const PROFILES = ['a22', 'native'];
const TYPES = ['snap', 'video', 'bot'];
const TAGS = ['smoke', 'per-wave', 'final', 'slow-kid', 'avd-special'];
const PLANNED_GAMES = ['shadow-match', 'feed-mascot', 'memory-match', 'jigsaw', 'trace-letter'];
const PARAM_KEYS = ['screen', 'lesson', 'game', 'round', 'seed', 'progress', 'anim', 'time', 'hints', 'tutorial', 'scenario', 'persist', 'limit', 'think', 'wrong', 'g1Id', 'topic', 'camera', 'assets'];
const errors = [];
const warns = [];
const err = (id, m) => errors.push(`[${id}] ${m}`);

let list;
try {
  list = loadCatalog();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const lessons = loadLessons();
const lessonIds = new Set(lessons.map((l) => l.id));
const gameTypes = new Set([...registeredGameTypes(), ...PLANNED_GAMES]);

const seen = new Set();
for (const s of list) {
  const id = s.id ?? '(không id)';
  if (!/^[a-z0-9-]+$/.test(s.id || '')) err(id, 'id phải khớp [a-z0-9-]+');
  if (seen.has(s.id)) err(id, 'id trùng');
  seen.add(s.id);
  if (!s.title) err(id, 'thiếu title');
  if (!s.flow || !/^flows\/.+\.yaml$/.test(s.flow)) err(id, 'flow phải dạng flows/.../x.yaml');
  if (!PROFILES.includes(s.profile)) err(id, `profile ∈ ${PROFILES}`);
  if (!TYPES.includes(s.type)) err(id, `type ∈ ${TYPES}`);
  if (s.params && (typeof s.params !== 'object' || Array.isArray(s.params))) err(id, 'params phải là object');
  const p = s.params ?? {};
  for (const k of Object.keys(p)) if (!PARAM_KEYS.includes(k)) err(id, `params.${k} không phải tham số deep link (${PARAM_KEYS})`);
  if (p.screen !== undefined && !QA_SCREENS.includes(p.screen)) err(id, `params.screen ∈ ${QA_SCREENS}`);
  if (p.seed !== undefined && !Number.isInteger(p.seed)) err(id, 'params.seed phải là số nguyên (vd 1), không phải chuỗi');
  if (p.progress !== undefined && !QA_PROGRESS.includes(p.progress)) err(id, `params.progress ∈ ${QA_PROGRESS}`);
  if (p.anim !== undefined && !['off', 'fast', 'real'].includes(p.anim)) err(id, 'params.anim ∈ off|fast|real');
  if (p.hints !== undefined && !['on', 'off'].includes(p.hints)) err(id, 'params.hints ∈ on|off');
  if (p.limit !== undefined && !['on', 'off'].includes(p.limit)) err(id, 'params.limit ∈ on|off');
  if (p.tutorial !== undefined && p.tutorial !== 'skip') err(id, 'params.tutorial chỉ có giá trị skip');
  if (p.time !== undefined && !(typeof p.time === 'number' && p.time > 0 && p.time <= 100)) err(id, 'params.time số trong (0,100]');
  if (p.camera !== undefined && !['on', 'off'].includes(p.camera)) err(id, 'params.camera ∈ on|off');
  if (p.assets !== undefined && p.assets !== 'stub') err(id, 'params.assets chỉ có giá trị stub');
  if (p.topic !== undefined && !/^[a-z0-9-]+$/.test(String(p.topic))) err(id, 'params.topic dạng id chủ đề [a-z0-9-]+');
  // Chế độ bé chậm (T131): think = ms nghỉ trước mỗi lần chạm (0..30000), wrong = 0|1 (chạm sai 1 lần mỗi màn), g1Id = video-game nếu game 1 là video.
  if (p.think !== undefined && !(Number.isInteger(p.think) && p.think >= 0 && p.think <= 30000)) err(id, 'params.think số nguyên ms trong [0,30000]');
  if (p.wrong !== undefined && ![0, 1].includes(p.wrong)) err(id, 'params.wrong ∈ 0|1');
  if (p.g1Id !== undefined && p.g1Id !== 'video-game') err(id, 'params.g1Id chỉ có giá trị video-game');
  if (p.game !== undefined && !gameTypes.has(p.game)) err(id, `params.game không phải gameType thật: ${p.game} (${[...gameTypes]})`);
  if (p.lesson !== undefined && !lessonIds.has(p.lesson)) err(id, `params.lesson không có trong content/lessons: ${p.lesson}`);
  const mm = scenarioGameMismatch(s, lessons);
  if (mm) err(id, mm);
  for (const m of validateExpect(s)) err(id, m);
  if (s.after !== undefined && (!Array.isArray(s.after) || s.after.some((a) => typeof a !== 'string'))) err(id, 'after: mảng chuỗi (hook của snap)');
  for (const l of s.links ?? []) if (!/^(FR-\d+|SC-\d+|T\d+)$/.test(l)) err(id, `link không hợp lệ: ${l}`);
  if (!Array.isArray(s.rubric) || !s.rubric.length || s.rubric.some((r) => !/^R\d+$/.test(r))) err(id, 'rubric: mảng R<n> không rỗng');
  if (!Array.isArray(s.baseline)) err(id, 'baseline phải là mảng (có thể rỗng)');
  if (!Array.isArray(s.tags) || !s.tags.length || s.tags.some((t) => !TAGS.includes(t))) err(id, `tags ⊂ ${TAGS}`);
  if (!/^T\d+$/.test(s.owner || '')) err(id, 'owner dạng Txxx');
  if (s.flow && !fs.existsSync(path.join(QA_DIR, s.flow))) warns.push(`cảnh báo [${id}]: chưa có file flow ${s.flow}`);
}

for (const w of warns) console.warn(w);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`scenarios.yaml OK (${list.length} kịch bản)`);
