// T159: coverage catalog/flows. Chạy: node tools/qa/coverage.mjs  (qa:coverage). FAIL (exit 1) nếu:
//  (1) gameType đã đăng ký (src/games/index.ts) VÀ có bài dùng mà không có flows/games/<gameType>.yaml;
//  (2) một lesson/review trong content/lessons không có kịch bản (params.lesson) nào trong catalog;
//  (3) testID (literal) mà flow tham chiếu không còn trong src/ (hỗ trợ testID dựng động: `prefix-${...}`, `prefix-N`);
//  (3b) theo từng game: testID điều khiển (target-*, piece-*, dot-*) của flows/games/<game>*.yaml phải có trong src/games/<game>/;
//  (4) catalog tham chiếu flow không tồn tại.
// Cảnh báo (không FAIL): gameType đăng ký nhưng chưa có bài; flow mồ côi (không kịch bản nào dùng).
// CHƯA nối vào `npm run check` — xem ghi chú ở tasks.md T159: nối khi catalog/flows của game mới (W3) đã có để không làm đỏ.
import fs from 'node:fs';
import path from 'node:path';
import { idInText } from './lib/ids.mjs';
import { loadCatalog, loadLessons, registeredGameTypes, loadYaml, QA_DIR, REPO, walk } from './lib/catalog.mjs';

const fails = [];
const warns = [];
const catalog = loadCatalog();
const lessons = loadLessons();
const registered = registeredGameTypes();
const usedTypes = new Set(lessons.flatMap((l) => l.gameTypes));

// (1) gameType <-> flow
for (const g of registered) {
  const flow = path.join(QA_DIR, 'flows', 'games', `${g}.yaml`);
  if (!usedTypes.has(g)) warns.push(`gameType ${g}: đã đăng ký nhưng chưa có bài nào dùng (không yêu cầu flow)`);
  else if (!fs.existsSync(flow)) fails.push(`(1) gameType ${g}: thiếu flows/games/${g}.yaml`);
}
for (const t of usedTypes) if (!registered.includes(t)) warns.push(`gameType ${t}: có bài dùng nhưng chưa đăng ký trong registry (game mới, flow viết cùng task T104–T109)`);

// (2) lesson/review <-> kịch bản
const covered = new Set(catalog.map((s) => s.params?.lesson).filter(Boolean));
for (const l of lessons) if (!covered.has(l.id)) fails.push(`(2) ${l.kind} ${l.id}: không có kịch bản nào (params.lesson: ${l.id})`);

// (4) catalog -> flow tồn tại
const usedFlows = new Set();
for (const s of catalog) {
  usedFlows.add(path.normalize(s.flow));
  if (!fs.existsSync(path.join(QA_DIR, s.flow))) fails.push(`(4) kịch bản ${s.id}: flow không tồn tại: ${s.flow}`);
}

// (3) testID trong flow <-> src/
const src = walk(path.join(REPO, 'src'), ['.ts', '.tsx']).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const idInSrc = (id) => idInText(src, id);
const flowFiles = walk(path.join(QA_DIR, 'flows'), ['.yaml']).filter((f) => !f.includes(`${path.sep}_spike${path.sep}`));
const idRe = /\bid:\s*["']?([A-Za-z0-9_-]+(?:\$\{[^}]*\}[A-Za-z0-9_-]*)*)["']?\s*$/gm;
for (const f of flowFiles) {
  const rel = path.relative(QA_DIR, f).replace(/\\/g, '/');
  const text = fs.readFileSync(f, 'utf8');
  for (const m of text.matchAll(idRe)) {
    const id = m[1];
    if (id.includes('${') || id.startsWith('__')) continue; // động theo env / id giả dùng để chờ
    if (!idInSrc(id)) fails.push(`(3) ${rel}: testID "${id}" không còn trong src/`);
  }
  // id: truyền qua env target/wrong1/... trong runFlow env
  for (const m of text.matchAll(/\b(?:target|wrong1|wrong2):\s*["']?(target-[A-Za-z0-9-]+)["']?/g)) {
    if (!idInSrc(m[1])) fails.push(`(3) ${rel}: testID "${m[1]}" không còn trong src/`);
  }
  if (!rel.startsWith('flows/_lib/') && !usedFlows.has(path.normalize(rel))) warns.push(`flow mồ côi (không kịch bản nào dùng): ${rel}`);
}

// (3b) theo từng game: flow games/<game>[-idle|-tutorial|-wrong].yaml chỉ được dùng testID điều khiển (target-*, piece-*, dot-*, trace-*, jigsaw*)
// có trong src/games/<game>/ (hoặc qua qaTargetIds). Ngầm định: _lib/wrong-tap (không đổi env) => target-wrong-1/2; finish-game/tap-target => target-correct.
const gameSrcCache = {};
const gameSrc = (g) => (gameSrcCache[g] ??= fs.existsSync(path.join(REPO, 'src', 'games', g))
  ? walk(path.join(REPO, 'src', 'games', g), ['.ts', '.tsx']).map((f) => fs.readFileSync(f, 'utf8')).join('\n') : null);
const GAME_ID = /^(target-|piece-|dot-|trace-|jigsaw)/;
for (const f of flowFiles) {
  const rel = path.relative(QA_DIR, f).replace(/\\/g, '/');
  const mg = rel.match(/^flows\/games\/(.+?)(?:-idle|-tutorial|-wrong)?\.yaml$/);
  if (!mg) continue;
  const game = mg[1];
  const gs = gameSrc(game);
  if (gs === null) continue; // game chưa đăng ký/nguồn nằm nơi khác
  const text = fs.readFileSync(f, 'utf8');
  const ids = new Set();
  for (const m of text.matchAll(idRe)) if (!m[1].includes('${')) ids.add(m[1]);
  for (const m of text.matchAll(/(?:target|wrong1|wrong2):\s*["']?(target-[A-Za-z0-9-]+)["']?/g)) ids.add(m[1]);
  if (/_lib\/wrong-tap\.yaml/.test(text) && !/wrong1:/.test(text)) { ids.add('target-wrong-1'); ids.add('target-wrong-2'); }
  if (/_lib\/(finish-game|tap-target)\.yaml/.test(text)) ids.add('target-correct');
  for (const id of ids) if (GAME_ID.test(id) && !idInText(gs, id)) fails.push(`(3b) ${rel}: testID "${id}" không có trong src/games/${game}/ (game này không có đích đó)`);
}
void loadYaml;

for (const w of warns) console.warn(`cảnh báo: ${w}`);
if (fails.length) {
  console.error([...new Set(fails)].join('\n'));
  console.error(`coverage: FAIL (${new Set(fails).size} lỗi)`);
  process.exit(1);
}
console.log(`coverage: OK (${registered.length} gameType, ${lessons.length} bài, ${catalog.length} kịch bản, ${flowFiles.length} flow)`);
