// T132: liệt kê kịch bản CHƯA có số đo cho check R (vd R4 R5) ở lượt mới nhất -> chạy lại đúng các kịch bản đó bằng qa:parallel.
// Không cần thiết bị: chỉ đọc .qa-out/*/results/<id>.json (cùng cách gom/ưu tiên với qa:collect) + tests/qa/scenarios.yaml.
//   npm run qa:missing -- R4 R5 [--build-current] [--json] [--qa-out <dir>]
// stdout: mỗi dòng một id (hoặc JSON với --json); tổng số + thống kê in ra stderr để dùng được trong pipe/`$(...)`.
import path from 'node:path';
import { REPO, loadCatalog } from './lib/catalog.mjs';
import { loadConfig, listWaveDirs, loadBuilds, loadLedgers, currentBuild, resolveBuild } from './final-collect.mjs';
import { mergeWaveDirs } from './report.mjs';
import { selectMissing, parseArgs } from './lib/missing-checks.mjs';

const HELP = `Dùng: npm run qa:missing -- R4 R5 [--build-current] [--json] [--qa-out <dir>]
  In id kịch bản (catalog có R trong rubric) mà lượt MỚI NHẤT không có số đo cho R (kể cả chưa từng chạy).
  --build-current  lượt không thuộc bản app hiện tại (theo build-log/fingerprint như qa:collect) cũng coi là chưa đo
  --json           in JSON {rs,total,byR,missing:[{id,rs,reasons}]}`;

const a = parseArgs(process.argv.slice(2));
if (process.argv.includes('--help') || process.argv.includes('-h')) { console.log(HELP); process.exit(0); }
if (a.errors.length) { console.error(`${a.errors.join('\n')}\n${HELP}`); process.exit(2); }

const qaOut = path.resolve(a.qaOut ?? path.join(REPO, '.qa-out'));
const cfg = loadConfig();
const dirs = listWaveDirs(qaOut, cfg);
const { results } = mergeWaveDirs(dirs);
let isCurrent = null;
if (a.buildCurrent) {
  const builds = loadBuilds(qaOut);
  const ctx = { builds, ledgers: loadLedgers(qaOut), current: currentBuild(builds, cfg) };
  isCurrent = (r) => resolveBuild({ fingerprintId: r.runFingerprint, startedAt: r.timing?.startedAt, wave: null }, ctx).current === true;
}
const sel = selectMissing(loadCatalog(), results, a.rs, isCurrent);

if (a.json) console.log(JSON.stringify({ rs: a.rs, buildCurrent: a.buildCurrent, ...sel }, null, 2));
else for (const m of sel.missing) console.log(m.id);
const per = a.rs.map((R) => `${R}: ${sel.byR[R].missing}/${sel.byR[R].applicable}`).join(', ');
console.error(`qa:missing ${a.rs.join(' ')}${a.buildCurrent ? ' --build-current' : ''}: ${sel.total} kịch bản thiếu số đo (${per}); ${results.length} kết quả mới nhất từ ${dirs.length} wave.`);
