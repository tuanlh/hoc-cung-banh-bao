// Chạy kịch bản QA song song trên nhiều emulator (mỗi máy một tiến trình snap.mjs độc lập), rồi gộp báo cáo.
//
// Dùng:
//   node tools/qa/parallel.mjs --devices emulator-5556,emulator-5558 --wave T130-s1 <id> [id...]
//   node tools/qa/parallel.mjs --devices A,B --wave W --tag per-wave [--only <chuỗi con>]
// Tuỳ chọn:
//   --standard <serial>  máy chuẩn chạy nhóm tuần tự (mặc định: máy đầu tiên của --devices)
//   --parallel-all       KHÔNG tách nhóm video/idle (mặc định: video, *-idle, lobby-hint-arrow chạy SAU CÙNG, tuần tự, trên máy chuẩn)
//   --static  chế độ cũ: chia tĩnh theo shard (LPT theo ước lượng) rồi mỗi máy chạy một tiến trình snap. Mặc định: HÀNG ĐỢI ĐỘNG — mọi máy rút kịch bản kế tiếp
//             (xếp giảm dần theo thời lượng ước tính, LPT), mỗi kịch bản một tiến trình snap -> không lệch tải khi một máy chậm/bị treo.
//   --no-keep-awake  không giữ host thức (mặc định bật trên Windows; env QA_KEEP_AWAKE=0 cũng tắt)
//   --no-mid  --scenario-timeout <phút>  --out <dir>  --dry-run (chỉ in kế hoạch)  --merge-only (chỉ gộp báo cáo từ các thư mục đã có)
//   --budget-min <N>  ngân sách tổng wave (phút; 0 = không giới hạn; env QA_WAVE_BUDGET_MIN; mặc định max(20, 1,5 x ETA)). Hết ngân sách: không bắt đầu kịch bản mới, chờ
//             kịch bản đang chạy tối đa 2 phút rồi kill; phần còn lại "CHƯA CHẠY" trong report, exit 5. Tiến độ sống: .qa-out/<wave>/progress.json (npm run qa:status -- <wave>).
//   --checkpoint-min=<phút>  chu kỳ checkpoint (mặc định 5; env QA_CHECKPOINT_MS ms; ngưỡng tiến độ env QA_CHECKPOINT_MIN_RATIO, mặc định 60 = 60%)
//   --on-miss=stop|warn  khi checkpoint MISS: stop (mặc định) = ngừng phát kịch bản mới, chờ kịch bản đang chạy, ghi checkpoint-miss.json, exit 6; warn = chỉ cảnh báo
//   --no-checkpoint  tắt hẳn checkpoint (không nên). Mỗi chu kỳ in MỘT dòng `CHECKPOINT ...` và ghi <out>/<wave>/checkpoint-<n>.json (chỉ áp cho hàng đợi động).
//   --fail-fast / --no-fail-fast  sau lỗi đầu tiên (FAIL/infra-error/stall) KHÔNG phát kịch bản mới, chờ kịch bản đang chạy xong, ghi fail-fast.json + notRun để --resume; mặc định BẬT khi lượt chạy có > 4 kịch bản.
//   --resume  CHẠY TIẾP wave đã dừng (checkpoint MISS / hết ngân sách / máy mất) mà KHÔNG chạy lại từ đầu: chỉ chạy kịch bản chưa chạy + FAIL/review/infra-error;
//             kịch bản đã PASS (kể cả PASS flaky) được GIỮ NGUYÊN. Cần --wave đã tồn tại trong <out>/<wave>; bỏ trống --devices/--tag/--only/id thì lấy từ
//             <out>/<wave>/run-args.json (tham số của lượt trước). In đầu lượt 'RESUME: giữ N PASS, chạy lại M (chưa chạy a, lỗi b)'. Từ chối nếu lượt trước còn sống
//             (progress.json: pid còn + cập nhật gần đây). Checkpoint đánh số tiếp; ETA/ngân sách chỉ tính cho phần còn lại; report/summary/progress phản ánh TOÀN WAVE.
//   --rerun <id...>  (cùng --resume) chạy lại có chủ ý các kịch bản dù đã PASS (nhận mọi tham số tới cờ '--' kế tiếp).
//   --rerun-pass-older-than-build  (cùng --resume) chạy lại các PASS được chạy ở bản app KHÁC bản hiện tại (dấu vân tay: md5 bundle build-log > APK > adb). Mặc định chỉ CẢNH BÁO
//             và đánh dấu 'PASS ở bản app cũ' trong report, vẫn giữ PASS.
//   --help  in hướng dẫn này.
// Retry: tổng số kịch bản được retry trong cả wave <= 15% (tối thiểu 1); hàng đợi động cấp "giấy phép retry" cho từng tiến trình snap.
// Mỗi shard: wave `<wave>-<serial>` (log `<out>/<wave>-<serial>.log`), tiến trình spawn detached (sống tiếp nếu tiến trình cha chết;
// khi đó chạy lại với --merge-only để gộp). Kết quả cũ không bị ghi đè (snap giữ results, infra-error không đè kết quả thật).
// Gộp: `<out>/<wave>/{report.md,summary.json}`. Mỗi máy được kiểm tra ensureDevice trước khi chạy; máy mất -> dừng, không chạy gì.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ensureDevice, listDevices, qaEnv, REPO_ROOT, killTree, cleanMaestroDriver, createSuspendMonitor, activitySignature, stallMs, findProcesses } from './env.mjs';
import { loadCatalog, catalogHash } from './lib/catalog.mjs';
import { selectScenarios, shardScenarios, loadDurations, validateWaveName, timeoutOf } from './snap.mjs';
import { startKeepAwake, keepAwakeEnabled } from './lib/keepAwake.mjs';
import { estimateDuration, lptOrder, runDynamicQueue } from './lib/schedule.mjs';
import { writeMergedReport } from './report.mjs';
import { resolveCheckpointConfig, createCheckpointMonitor, createNullMonitor, readResultInfo, CHECKPOINT_MISS_EXIT, nextCheckpointNumber } from './lib/checkpoint.mjs';
import {
  loadRunArgs, saveRunArgs, applyResumeArgs, loadRuns, saveRuns, nextRunIndex, cumulativeWallMs, waveLiveness, computeFingerprint, compareFingerprints, readAdbPackageInfo,
  loadPrior, planResume, stampResult, archiveEvidence, knownSourceDirs, buildResumeCommand, buildResumeMeta,
} from './lib/resume.mjs';
import { resolveFailFast, createFailFast } from './lib/failfast.mjs';
import { estimateEtaMs, resolveBudget, createBudget, createProgress, shardWatchdog, recoverDevice, formatProgressLine, weightOf, fmtDur } from './lib/progress.mjs';

const SNAP = path.join(REPO_ROOT, 'tools', 'qa', 'snap.mjs');
const VIDEO = path.join(REPO_ROOT, 'tools', 'qa', 'video.mjs');

/** Kịch bản không nên chia song song: video (đo độ mượt), *-idle và lobby-hint-arrow (đo thời điểm gợi ý). */
export function isTimingSensitive(s) {
  return s.type === 'video' || /-idle$/.test(s.id) || s.id === 'lobby-hint-arrow';
}

export function parseParallelArgs(argv) {
  const a = { devices: [], wave: null, tag: null, only: null, ids: [], standard: null, parallelAll: false, out: path.join(REPO_ROOT, '.qa-out'),
    mid: true, timeoutMin: null, dryRun: false, mergeOnly: false, static: false, keepAwake: true, budgetMin: null,
    checkpointMin: null, noCheckpoint: false, onMiss: null, failFast: null,
    resume: false, rerun: [], rerunOlder: false, help: false, explicit: new Set() };
  const ex = (n) => a.explicit.add(n);
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--resume') a.resume = true;
    else if (k === '--help' || k === '-h') a.help = true;
    else if (k === '--rerun-pass-older-than-build') a.rerunOlder = true;
    else if (k === '--rerun') {
      while (i + 1 < argv.length && !argv[i + 1].startsWith('--')) a.rerun.push(argv[++i]);
      if (!a.rerun.length) throw new Error('--rerun cần ít nhất một id kịch bản');
    }
    else if (k === '--checkpoint-min') a.checkpointMin = argv[++i];
    else if (k.startsWith('--checkpoint-min=')) a.checkpointMin = k.slice('--checkpoint-min='.length);
    else if (k === '--on-miss') a.onMiss = argv[++i];
    else if (k.startsWith('--on-miss=')) a.onMiss = k.slice('--on-miss='.length);
    else if (k === '--no-checkpoint') a.noCheckpoint = true;
    else if (k === '--fail-fast') a.failFast = true;
    else if (k === '--no-fail-fast') a.failFast = false;
    else if (k === '--devices') { ex('devices'); a.devices = String(argv[++i] || '').split(',').map((x) => x.trim()).filter(Boolean); }
    else if (k === '--wave') a.wave = validateWaveName(argv[++i]);
    else if (k === '--tag') { ex('tag'); a.tag = argv[++i]; }
    else if (k === '--only') { ex('only'); a.only = argv[++i]; }
    else if (k === '--standard') { ex('standard'); a.standard = argv[++i]; }
    else if (k === '--out') { ex('out'); a.out = path.resolve(argv[++i]); }
    else if (k === '--parallel-all') { ex('parallelAll'); a.parallelAll = true; }
    else if (k === '--no-mid') { ex('mid'); a.mid = false; }
    else if (k === '--scenario-timeout') { ex('timeoutMin'); a.timeoutMin = argv[++i]; }
    else if (k === '--dry-run') a.dryRun = true;
    else if (k === '--merge-only') a.mergeOnly = true;
    else if (k === '--budget-min') {
      const v = argv[++i];
      if (v === undefined || !Number.isFinite(Number(v)) || Number(v) < 0) throw new Error(`--budget-min cần số phút >= 0 (nhận: ${v})`);
      a.budgetMin = Number(v);
    }
    else if (k === '--static') { ex('static'); a.static = true; }
    else if (k === '--no-keep-awake') { ex('keepAwake'); a.keepAwake = false; }
    else if (k.startsWith('--')) throw new Error(`Cờ không hợp lệ: ${k}`);
    else { ex('ids'); a.ids.push(k); }
  }
  for (const [flag, key] of [['--checkpoint-min', 'checkpointMin'], ['--no-checkpoint', 'noCheckpoint'], ['--on-miss', 'onMiss'], ['--fail-fast', 'failFast'], ['--no-fail-fast', 'failFast']]) if (argv.some((x) => x === flag || x.startsWith(`${flag}=`))) ex(key);
  a.standard ||= a.devices[0];
  return a;
}

/** Kế hoạch: {shards:[{serial, ids}], serialSnap:[id], serialVideo:[id]} (thuần, test được). */
export function planParallel(list, a, durations = new Map()) {
  const seq = a.parallelAll ? [] : list.filter(isTimingSensitive);
  const par = a.parallelAll ? list : list.filter((s) => !isTimingSensitive(s));
  const n = a.devices.length;
  const shards = a.devices.map((serial, i) => ({ serial, ids: par.length ? shardScenarios(par, { index: i + 1, total: n }, (s) => durations.get(s.id)).map((s) => s.id) : [] }));
  const queue = lptOrder(par, (s) => durations.get(s.id) ?? estimateDuration(s)).map((s) => s.id);
  return { queue, shards, serialSnap: seq.filter((s) => s.type !== 'video').map((s) => s.id), serialVideo: seq.filter((s) => s.type === 'video').map((s) => s.id) };
}

/** Ngân sách retry cả wave: max(3, 15% số kịch bản) (wave nhỏ vẫn được 3 retry). */
export const retryCap = (total, ratio = 0.15, min = 3) => Math.max(min, Math.floor(total * ratio));

/** Kịch bản có lượt retry (>1 lượt thuộc lần chạy này) trong thư mục wave của một máy? Đọc results/<id>.json hoặc infra/<id>.json. */
export function wasRetried(waveDir, id) {
  for (const d of ['results', 'infra']) {
    try {
      const r = JSON.parse(fs.readFileSync(path.join(waveDir, d, `${id}.json`), 'utf8'));
      if ((r.attempts || []).filter((x) => !x.priorRun).length > 1) return true;
    } catch { /* không có */ }
  }
  return false;
}

/** Trạng thái kết quả của kịch bản trong MỘT thư mục wave (results/ rồi infra/); 'no-result' nếu không có. Thuần (test được). */
export function readScenarioStatus(waveDir, id) {
  for (const d of ['results', 'infra']) {
    try { return JSON.parse(fs.readFileSync(path.join(waveDir, d, `${id}.json`), 'utf8')).status ?? 'no-result'; } catch { /* không có */ }
  }
  return 'no-result';
}

/** results/<id>.json trong thư mục wave có mtime >= sinceMs (kết quả của lượt này)? Thuần (test được). */
export function isFreshResult(waveDir, id, sinceMs) {
  try { return fs.statSync(path.join(waveDir, 'results', `${id}.json`)).mtimeMs >= sinceMs; } catch { return false; }
}

/** Chạy node script detached, log ra file; trả Promise<exitCode>. Tiến trình con sống độc lập với cha. */
function runDetached(script, args, logFile, onSpawn) {
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  const fd = fs.openSync(logFile, 'a');
  return new Promise((resolve) => {
    const c = spawn(process.execPath, [script, ...args], { env: qaEnv(), detached: true, windowsHide: true, stdio: ['ignore', fd, fd], cwd: REPO_ROOT });
    onSpawn?.(c);
    c.on('error', () => resolve(-1));
    c.on('exit', (code) => { try { fs.closeSync(fd); } catch { /* đã đóng */ } resolve(code ?? -1); });
    console.log(`  pid ${c.pid}: ${path.basename(script)} ${args.join(' ').slice(0, 200)}`);
  });
}

/** In khối chú thích đầu file (hướng dẫn dùng). */
function printHelp() {
  const lines = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split(/\r?\n/);
  const end = lines.findIndex((l) => !l.startsWith('//'));
  console.log(lines.slice(0, end).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
}

async function main() {
  let a;
  try { a = parseParallelArgs(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(2); }
  if (a.help) { printHelp(); return; }
  if ((a.rerun.length || a.rerunOlder) && !a.resume) { console.error('--rerun / --rerun-pass-older-than-build chỉ dùng cùng --resume'); process.exit(2); }
  if (a.resume && a.mergeOnly) { console.error('--resume và --merge-only không đi cùng nhau'); process.exit(2); }
  if (a.resume) {
    if (!a.wave) { console.error('Thiếu --wave <tên>: --resume cần tên wave đã chạy.'); process.exit(2); }
    const wd = path.join(a.out, a.wave);
    if (!fs.existsSync(wd)) { console.error(`--resume: wave "${a.wave}" chưa tồn tại (${wd}); chưa có gì để chạy tiếp. Chạy lượt đầu không kèm --resume (hoặc kiểm tra --out).`); process.exit(2); }
    const saved = loadRunArgs(wd);
    a = applyResumeArgs(a, saved);
    console.log(saved ? `--resume: tham số lấy từ ${path.join(wd, 'run-args.json')} (tham số gõ rõ ràng thắng): devices=${a.devices.join(',') || '-'} tag=${a.tag ?? '-'} only=${a.only ?? '-'} ids=${a.ids.length}` : '--resume: không có run-args.json (wave tạo trước tính năng resume): dùng tham số trên dòng lệnh.');
  }
  if (!a.devices.length) { console.error('Thiếu --devices <serial,serial,...>'); process.exit(2); }
  if (!a.wave) { console.error('Thiếu --wave <tên>'); process.exit(2); }
  if (!a.devices.includes(a.standard)) { console.error(`--standard ${a.standard} không nằm trong --devices`); process.exit(2); }
  const waveDirOf = (serial, suffix = '') => path.join(a.out, `${a.wave}-${serial}${suffix}`);
  const mergedDir = path.join(a.out, a.wave); // thư mục wave gộp (report.md/summary.json/progress.json/runs.json/run-args.json)
  const ledger = loadRuns(mergedDir); // sổ cái các lượt (runs.json); lượt này được thêm vào sau khi qua kiểm tra máy
  const srcDirs = () => knownSourceDirs({ out: a.out, wave: a.wave, devices: a.devices, ledger });
  /** meta resume cho report/summary: các lượt, vân tay, PASS ở bản app cũ; waveMs = cộng dồn thời gian tường các lượt (khi >1 lượt). */
  const reportExtra = (fp) => {
    if (!ledger.runs.length) return {};
    const fpNow = fp ?? ledger.runs.at(-1).fingerprint;
    const results = [...loadPrior(srcDirs(), mergedDir).byId.values()];
    return { fingerprint: fpNow, resume: buildResumeMeta({ ledger, fingerprint: fpNow, results }), ...(ledger.runs.length > 1 ? { waveMs: cumulativeWallMs(ledger) } : {}) };
  };
  const mergeAll = (notRunMeta = null, extra = {}) => {
    const sum = writeMergedReport(srcDirs(), mergedDir, { wave: a.wave, useBase: true, ...extra, ...(notRunMeta ? { budgetNotRun: notRunMeta } : {}) });
    console.log(`Báo cáo gộp: ${path.join(mergedDir, 'report.md')}  (${sum.total} kịch bản: FAIL ${sum.fail}, infra-error ${sum.infra}, cần xem lại ${sum.review})`);
    return sum;
  };
  if (a.mergeOnly) { const s = mergeAll(null, reportExtra(null)); process.exit(s.fail ? 1 : s.infra ? 3 : 0); }

  const list = selectScenarios(loadCatalog(), { ids: a.ids, tag: a.tag, only: a.only });
  if (!list.length) { console.error('Không có kịch bản nào khớp.'); process.exit(2); }
  const missing = a.ids.filter((id) => !list.some((s) => s.id === id));
  if (missing.length) { console.error(`Không có id: ${missing.join(', ')}`); process.exit(2); }
  const live0 = waveLiveness(mergedDir);
  if (live0.alive) { console.error(`TỪ CHỐI: wave "${a.wave}" đang có lượt chạy khác (${live0.reason}). Chờ lượt đó xong (npm run qa:status -- ${a.wave}) hoặc dừng nó rồi chạy lại; hai lượt đè nhau sẽ hỏng kết quả.`); process.exit(2); }
  if (!a.dryRun) { // tiến trình snap mồ côi (spawn detached, sống tiếp khi cha chết) của chính wave này -> không chạy đè lên máy đang bận
    const serials = [...new Set([...a.devices, ...ledger.runs.flatMap((r) => r.devices ?? [])])];
    const orphans = serials.flatMap((sr) => findProcesses(['snap.mjs', `--wave ${a.wave}-${sr}`]));
    if (orphans.length) { console.error(`TỪ CHỐI: còn ${orphans.length} tiến trình snap của wave "${a.wave}" đang chạy (pid ${orphans.map((p) => p.pid).join(', ')}) — lượt trước chưa dừng hẳn. Chờ chúng xong hoặc dừng rồi chạy lại.`); process.exit(2); }
  }
  const buildLogPath = path.join(REPO_ROOT, '.qa-out', 'build-log.jsonl');
  let fp = computeFingerprint({ buildLogPath, catalog: catalogHash(), standard: a.standard });
  if (!a.dryRun) { // hỏi adb app đã cài (versionCode + lastUpdateTime) để làm dự phòng/ghi nhận; dry-run không đụng adb
    const lv = listDevices();
    fp = computeFingerprint({ buildLogPath, catalog: catalogHash(), standard: a.standard, adbInfo: Object.fromEntries(a.devices.map((s) => [s, lv.includes(s) ? readAdbPackageInfo(s) : null])) });
  }
  let runList = list;
  let rp = null;
  let prior = null;
  if (a.resume) {
    const bad = a.rerun.filter((id) => !list.some((s) => s.id === id));
    if (bad.length) { console.error(`--rerun: id không nằm trong danh sách kịch bản được chọn: ${bad.join(', ')}`); process.exit(2); }
    prior = loadPrior(srcDirs(), mergedDir);
    rp = planResume({ list, prior: prior.byId, infraIds: prior.infraIds, ledger, currentFpId: fp.id, rerun: a.rerun, rerunOlder: a.rerunOlder });
    const prevFp = ledger.runs.at(-1)?.fingerprint ?? null;
    const cmp = compareFingerprints(prevFp, fp);
    console.log(rp.line);
    console.log(`Dấu vân tay bản chạy: app ${fp.id ?? 'không xác định'} (${fp.source}), catalog ${fp.catalog}${a.dryRun ? ' [dry-run: chưa hỏi adb]' : ''}`);
    if (cmp.appChanged) console.warn(`CẢNH BÁO: bản app đã ĐỔI giữa các lượt (lượt trước ${prevFp.id} -> hiện tại ${fp.id}). ${rp.staleKept.length} PASS cũ vẫn được GIỮ (đánh dấu 'PASS ở bản app cũ' trong report); chạy lại có chủ ý bằng --rerun <id...> hoặc --rerun-pass-older-than-build.`);
    else if (rp.staleKept.length) console.warn(`CẢNH BÁO: ${rp.staleKept.length} PASS được chạy ở bản app khác bản hiện tại (${[...new Set(rp.staleKept.map((x) => x.fp))].join(', ')}): vẫn GIỮ; chạy lại có chủ ý bằng --rerun hoặc --rerun-pass-older-than-build.`);
    if (cmp.catalogChanged) console.warn(`CẢNH BÁO: catalog kịch bản đã đổi giữa các lượt (${prevFp.catalog} -> ${fp.catalog}); PASS cũ được chấm theo catalog cũ.`);
    if (!fp.id) console.warn('LƯU Ý: không xác định được dấu vân tay bản app (thiếu build-log/APK/adb): không so sánh bản app giữa các lượt.');
    if (rp.unknownFp.length) console.warn(`LƯU Ý: ${rp.unknownFp.length} PASS cũ không có dấu vân tay (lượt tạo trước tính năng resume): coi như hợp lệ.`);
    runList = list.filter((s) => rp.toRun.includes(s.id));
    if (!runList.length) {
      console.log(`RESUME: không còn kịch bản nào cần chạy (${rp.keep.length} PASS giữ nguyên).`);
      if (!a.dryRun) { const s0 = mergeAll(null, reportExtra(fp)); process.exit(s0.fail ? 1 : s0.infra ? 3 : 0); }
      return;
    }
  }
  const durations = loadDurations(a.out);
  const plan = planParallel(runList, a, durations);
  const byId = new Map(runList.map((s) => [s.id, s]));
  const serialIds = [...plan.serialSnap, ...plan.serialVideo];
  const etaMs = estimateEtaMs(plan.queue.map((id) => byId.get(id)), serialIds.map((id) => byId.get(id)), durations, a.devices.length);
  const bud = resolveBudget({ flag: a.budgetMin, etaMs });
  const overrideMs = a.timeoutMin && Number(a.timeoutMin) > 0 ? Number(a.timeoutMin) * 60_000 : null;
  console.log(`ETA ước tính: ${fmtDur(etaMs)} (tổng ước lượng ÷ ${a.devices.length} máy + pha tuần tự); ngân sách wave: ${bud.unlimited ? 'KHÔNG giới hạn' : fmtDur(bud.ms)} (${bud.source}); stall ${fmtDur(stallMs())}`);
  if (a.static) for (const sh of plan.shards) console.log(`Shard ${sh.serial}: ${sh.ids.length} kịch bản: ${sh.ids.join(', ')}`);
  if (plan.serialSnap.length || plan.serialVideo.length) console.log(`Tuần tự sau cùng trên ${a.standard}: snap [${plan.serialSnap.join(', ')}] video [${plan.serialVideo.join(', ')}]`);
  if (!a.static) console.log(`Hàng đợi động (${plan.queue.length} kịch bản, LPT): ${plan.queue.join(', ')}`);
  let cpCfg;
  try { cpCfg = resolveCheckpointConfig({ flagMin: a.checkpointMin, noCheckpoint: a.noCheckpoint, onMiss: a.onMiss }); } catch (e) { console.error(e.message); process.exit(2); }
  console.log(cpCfg.enabled && !a.static
    ? `Checkpoint mỗi ${fmtDur(cpCfg.intervalMs)}: tiến độ >= ${Math.round(cpCfg.minRatio * 100)}% kỳ vọng, không sự cố, có kịch bản xong; --on-miss=${cpCfg.onMiss} (MISS+stop -> exit ${CHECKPOINT_MISS_EXIT}). Lọc dòng bằng 'CHECKPOINT'.`
    : `Checkpoint: TẮT (${a.static ? '--static không có tiến độ chi tiết' : '--no-checkpoint'})`);
  if (a.dryRun) return;

  const live = listDevices();
  for (const s of a.devices) {
    if (!live.includes(s) || !ensureDevice(s)) { console.error(`Máy ${s} không sẵn sàng (adb devices: ${live.join(', ') || 'rỗng'}): DỪNG, chưa chạy gì.`); process.exit(4); }
  }
  const t0 = Date.now();
  const runIdx = nextRunIndex(ledger, !!prior?.byId?.size || fs.existsSync(path.join(mergedDir, 'results')));
  const entry = { n: runIdx, startedAt: new Date(t0).toISOString(), endedAt: null, wallMs: null, resume: a.resume, fingerprint: fp, devices: a.devices, standard: a.standard,
    plannedIds: runList.map((s) => s.id), keptIds: rp?.keep ?? [], rerunIds: rp?.rerun ?? [], ranIds: [], notRun: [], exit: null };
  ledger.runs.push(entry);
  saveRuns(mergedDir, ledger);
  saveRunArgs(mergedDir, a);
  if (a.resume) {
    const moved = archiveEvidence(srcDirs(), rp.toRun.filter((id) => prior.byId.has(id)), `run${runIdx - 1}`);
    if (moved.length) console.log(`Đã cất bằng chứng lượt trước (${moved.length} thư mục, hậu tố .run${runIdx - 1}) trước khi chạy lại.`);
  }
  const missFile = path.join(mergedDir, 'checkpoint-miss.json');
  if (fs.existsSync(missFile)) { try { fs.renameSync(missFile, path.join(mergedDir, `checkpoint-miss.run${runIdx - 1}.json`)); } catch { /* bỏ qua */ } }
  const keep = startKeepAwake({ enabled: a.keepAwake && keepAwakeEnabled(process.argv.slice(2)) });
  const common = ['--no-keep-awake', ...(a.mid ? [] : ['--no-mid']), ...(a.timeoutMin ? ['--scenario-timeout', a.timeoutMin] : []), '--out', a.out];
  const codes = {};
  const budget = createBudget({ ms: bud.ms });
  const weights = new Map(runList.map((s) => [s.id, weightOf(s, durations)]));
  // Tiến độ phản ánh TOÀN WAVE: các PASS giữ từ lượt trước tính là xong; ETA/ngân sách chỉ cho phần còn lại.
  const progress = createProgress({ wave: a.wave, dir: mergedDir, devices: a.devices, ids: list.map((s) => s.id), weights, etaMs, budget, stallMs: stallMs(), preDone: new Map((rp?.keep ?? []).map((id) => [id, 'pass'])), run: runIdx });
  let phase = 'parallel';
  const cp = cpCfg.enabled && !a.static
    ? createCheckpointMonitor({
      wave: a.wave, dir: mergedDir, intervalMs: cpCfg.intervalMs, minRatio: cpCfg.minRatio, onMiss: cpCfg.onMiss, total: runList.length, weights, startN: nextCheckpointNumber(mergedDir), kept: rp?.keep.length ?? 0,
      getSnapshot: () => progress.snapshot(),
      getWorkers: () => (phase === 'serial' ? 1 : Object.values(progress.snapshot().devices).filter((d) => d.state !== 'dead').length || 1),
    })
    : createNullMonitor();
  const ff = createFailFast({ enabled: resolveFailFast(a.failFast, runList.length) });
  console.log(ff.enabled ? `Fail-fast: BẬT (${a.failFast === true ? '--fail-fast' : `tự động, ${runList.length} > 4 kịch bản`}): sau lỗi đầu tiên (FAIL/infra/stall) không phát kịch bản mới, chờ kịch bản đang chạy xong rồi dừng; chạy tiếp bằng --resume. Tắt: --no-fail-fast.` : 'Fail-fast: TẮT (--no-fail-fast hoặc wave <= 4 kịch bản)');
  const ffTrip = (status, info) => { if (ff.record(status, info)) { console.error(`FAIL-FAST: ${info.id} -> ${status} (${info.serial ?? '-'}): KHÔNG phát kịch bản mới; chờ các kịch bản đang chạy xong.`); try { fs.writeFileSync(path.join(mergedDir, 'fail-fast.json'), JSON.stringify({ run: runIdx, ...ff.trigger }, null, 2)); } catch { /* bỏ qua */ } } };
  const mon = createSuspendMonitor();
  const active = new Map(); // serial -> {id, child, paths, sig, lastChangeAt, suspBase, timeoutMs, killed}
  const wdKills = {}; // id -> số lần watchdog kill
  const devKills = {}; // serial -> số lần watchdog kill
  const interrupted = []; // kịch bản bị kill do hết ngân sách / watchdog 2 lần
  let lastPrint = Date.now();
  let announced = false;
  const printProgress = () => { lastPrint = Date.now(); console.log(formatProgressLine(progress.snapshot())); };
  const supervise = () => {
    mon.tick();
    const now = Date.now();
    if (budget.expired() && !announced) { announced = true; console.error(`HẾT NGÂN SÁCH (${fmtDur(bud.ms)}): không bắt đầu kịch bản mới; chờ kịch bản đang chạy tối đa ${fmtDur(120_000)}.`); }
    for (const [serial, e] of active) {
      const sig = activitySignature(e.paths);
      if (sig !== e.sig) { e.sig = sig; e.lastChangeAt = now; e.suspBase = mon.suspendedMs; progress.touch(serial, now); }
      const idleMs = now - e.lastChangeAt - (mon.suspendedMs - e.suspBase);
      if (e.killed || !e.child) continue;
      const wd = shardWatchdog({ idleMs, timeoutMs: e.timeoutMs });
      if (wd.kill) { e.killed = 'watchdog'; console.error(`  WATCHDOG: ${serial}/${e.id} im lặng ${fmtDur(idleMs)} > ${fmtDur(wd.limitMs)} (2 x timeout): kill shard`); killTree(e.child.pid); }
      else if (budget.graceOver()) { e.killed = 'budget'; console.error(`  HẾT NGÂN SÁCH + 2 phút: kill ${serial}/${e.id}`); killTree(e.child.pid); }
    }
    progress.flush();
    if (now - lastPrint >= 120_000) printProgress();
  };
  const supTimer = setInterval(supervise, 5000);
  supTimer.unref?.();
  cp.start();
  /** Chạy một tiến trình con có theo dõi hoạt động (watchdog máy + kill khi quá ngân sách). Trả {code, killed}. */
  const runTracked = async (serial, id, script, args, logFile, paths, timeoutMs) => {
    const e = { id, child: null, paths, sig: activitySignature(paths), lastChangeAt: Date.now(), suspBase: mon.suspendedMs, timeoutMs, killed: null };
    active.set(serial, e);
    const code = await runDetached(script, args, logFile, (c) => { e.child = c; });
    active.delete(serial);
    return { code, killed: e.killed };
  };
  // suffix: '' = thư mục shard song song `<wave>-<serial>`; '-serial' = thư mục pha tuần tự `<wave>-<serial>-serial` (phải truyền đúng, nếu không luôn "không có kết quả mới").
  const readStatus = (serial, id, suffix = '') => readScenarioStatus(waveDirOf(serial, suffix), id);
  const hasFreshResult = (serial, id, suffix = '') => isFreshResult(waveDirOf(serial, suffix), id, t0);
  let notRun = [];
  console.log(a.static ? 'Pha song song (tĩnh)...' : 'Pha song song (hàng đợi động)...');
  if (a.static) {
    progress.setNote('--static: không có tiến độ chi tiết/ngân sách/watchdog máy (dùng hàng đợi động)');
    await Promise.all(plan.shards.filter((sh) => sh.ids.length).map(async (sh) => {
      const wave = `${a.wave}-${sh.serial}`;
      codes[sh.serial] = await runDetached(SNAP, ['--by-id', ...sh.ids, '--device', sh.serial, '--wave', wave, ...common], path.join(a.out, `${wave}.log`));
      console.log(`  ${sh.serial} xong, exit ${codes[sh.serial]} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }));
  } else {
    const cap = retryCap(runList.length);
    let retried = 0;
    let permits = 0;
    const q = await runDynamicQueue(plan.queue, a.devices, async (serial, id) => {
      if (!ensureDevice(serial)) { console.error(`  máy ${serial} mất: loại khỏi hàng đợi, trả ${id} cho máy khác`); codes[serial] = 4; progress.setDevice(serial, 'dead'); cp.recordIncident('device-lost', { serial, id, detail: 'ensureDevice thất bại trước kịch bản' }); return { requeue: true, dead: true }; }
      const permit = retried + permits < cap;
      if (permit) permits++;
      const wave = `${a.wave}-${serial}`;
      const waveDir = path.join(a.out, wave);
      const eff = timeoutOf(byId.get(id), { durations, timeoutOverrideMs: overrideMs });
      console.log(`  ${serial} <- ${id}${permit ? '' : ' (hết ngân sách retry: --no-retry)'} [timeout ${fmtDur(eff.ms)} ${eff.source}]`);
      progress.start(serial, id, { timeoutMs: eff.ms });
      const tStart = Date.now();
      const { code, killed } = await runTracked(serial, id, SNAP, ['--by-id', id, '--device', serial, '--wave', wave, ...common, ...(permit ? ['--retry-budget', '1'] : ['--no-retry'])],
        path.join(a.out, `${wave}.log`), [path.join(a.out, `${wave}.log`), path.join(waveDir, 'runs', id), path.join(waveDir, 'mid-runs', id)], eff.ms);
      if (permit) permits--;
      if (killed === 'watchdog') {
        wdKills[id] = (wdKills[id] ?? 0) + 1;
        devKills[serial] = (devKills[serial] ?? 0) + 1;
        progress.setDevice(serial, 'suspect');
        cp.recordIncident('stall', { serial, id, detail: 'watchdog kill (im lặng > 2 x timeout)' });
        ffTrip('stall', { serial, id });
        const rec = recoverDevice(serial, { clean: cleanMaestroDriver, ensure: (x) => ensureDevice(x, 30_000) });
        const drop = rec === 'dead' || devKills[serial] >= 2;
        console.error(`  máy ${serial} nghi hỏng (watchdog x${devKills[serial]}): dọn driver -> ${rec}${drop ? '; BỎ MÁY khỏi wave' : ''}`);
        if (drop) { codes[serial] = 4; progress.setDevice(serial, 'dead'); cp.recordIncident('device-lost', { serial, id, detail: 'bỏ máy sau watchdog' }); }
        else progress.setDevice(serial, 'idle');
        if (wdKills[id] >= 2) { interrupted.push(id); progress.finish(serial, id, 'no-result'); console.error(`  ${id}: watchdog kill 2 lần -> KHÔNG chạy lại, đánh dấu chưa chạy`); return drop ? { dead: true } : {}; }
        progress.requeue(serial, id);
        return drop ? { requeue: true, dead: true } : { requeue: true };
      }
      if (killed === 'budget') { interrupted.push(id); progress.finish(serial, id, 'no-result'); cp.recordIncident('timeout', { serial, id, detail: 'bị kill do hết ngân sách' }); return {}; }
      if (wasRetried(waveDir, id)) retried++;
      if (code === 4) { codes[serial] = 4; progress.requeue(serial, id); progress.setDevice(serial, 'dead'); cp.recordIncident('device-lost', { serial, id, detail: 'snap exit 4' }); return { requeue: true, dead: true }; }
      const info = readResultInfo(waveDir, id);
      stampResult(waveDir, id, { runIndex: runIdx, fingerprintId: fp.id, sinceMs: t0 });
      progress.finish(serial, id, info.status);
      cp.recordDone({ id, serial, ...info, durMs: Date.now() - tStart });
      ffTrip(info.status, { serial, id });
      printProgress();
      if (code !== 0 && (codes[serial] ?? 0) === 0) codes[serial] = code;
      return {};
    }, { shouldStop: () => budget.expired() || cp.stopped() || ff.tripped });
    for (const [w, ids] of Object.entries(q.assigned)) console.log(`  ${w}: ${ids.length} kịch bản`);
    notRun = [...q.left, ...interrupted];
    if (q.left.length && !budget.expired() && !cp.stopped() && !ff.tripped) { console.error(`CÒN ${q.left.length} kịch bản chưa chạy (mọi máy mất): ${q.left.join(', ')}`); codes.queue = 4; }
    console.log(`Retry: ${retried}/${cap} kịch bản`);
  }
  if (serialIds.length) {
    if (budget.expired() || cp.stopped() || ff.tripped) { notRun = [...new Set([...notRun, ...serialIds])]; console.error(`${cp.stopped() ? 'Checkpoint MISS' : ff.tripped ? 'Fail-fast' : 'Hết ngân sách'}: bỏ qua pha tuần tự (${serialIds.length} kịch bản chưa chạy).`); }
    else if (!ensureDevice(a.standard)) { console.error(`Máy chuẩn ${a.standard} mất: bỏ qua nhóm tuần tự.`); codes.serial = 4; }
    else {
      console.log(`Pha tuần tự trên ${a.standard}...`);
      phase = 'serial';
      const stdDir = waveDirOf(a.standard, '-serial');
      const maxTimeout = Math.max(0, ...serialIds.map((id) => timeoutOf(byId.get(id), { durations, timeoutOverrideMs: overrideMs }).ms));
      if (plan.serialSnap.length) {
        const wave = `${a.wave}-${a.standard}-serial`;
        for (const id of plan.serialSnap) progress.start(a.standard, id, { timeoutMs: maxTimeout * Math.max(1, plan.serialSnap.length) }); // cả nhóm chạy trong một tiến trình: trần hiển thị = tổng
        const r = await runTracked(a.standard, `serial:${plan.serialSnap.length} kịch bản`, SNAP, ['--by-id', ...plan.serialSnap, '--device', a.standard, '--wave', wave, ...common],
          path.join(a.out, `${wave}.log`), [path.join(a.out, `${wave}.log`), stdDir], maxTimeout);
        codes.serial = r.code;
        for (const id of plan.serialSnap) {
          const fresh = hasFreshResult(a.standard, id, '-serial');
          progress.finish(a.standard, id, fresh ? readStatus(a.standard, id, '-serial') : 'no-result');
          if (!fresh) { notRun.push(id); cp.recordIncident(r.killed === 'watchdog' ? 'stall' : 'infra', { serial: a.standard, id, detail: 'pha tuần tự không có kết quả mới' }); }
          else { stampResult(stdDir, id, { runIndex: runIdx, fingerprintId: fp.id, sinceMs: t0 }); cp.recordDone({ id, serial: a.standard, ...readResultInfo(stdDir, id) }); }
        }
        if (r.killed === 'watchdog') { cleanMaestroDriver(a.standard); codes.serial = 4; }
      }
      for (const id of plan.serialVideo) {
        if (budget.expired() || cp.stopped() || ff.tripped) { notRun.push(id); continue; }
        if (!ensureDevice(a.standard)) { console.error(`Máy chuẩn ${a.standard} mất: dừng video.`); cp.recordIncident('device-lost', { serial: a.standard, id }); break; }
        progress.start(a.standard, id, { timeoutMs: maxTimeout });
        const tVideo = Date.now();
        const r = await runTracked(a.standard, id, VIDEO, ['--by-id', id, '--device', a.standard, '--wave', `${a.wave}-video`], path.join(a.out, `${a.wave}-video.log`),
          [path.join(a.out, `${a.wave}-video.log`), path.join(a.out, `${a.wave}-video`)], maxTimeout);
        codes[`video:${id}`] = r.code;
        progress.finish(a.standard, id, r.killed ? 'no-result' : r.code === 0 ? 'pass' : 'fail');
        if (!r.killed) ledger.video[id] = { status: r.code === 0 ? 'pass' : 'fail', runIndex: runIdx, runFingerprint: fp.id }; // video không có results/: ghi vào sổ cái để resume biết đã PASS
        if (r.killed) { notRun.push(id); cleanMaestroDriver(a.standard); cp.recordIncident(r.killed === 'watchdog' ? 'stall' : 'timeout', { serial: a.standard, id, detail: `video bị kill (${r.killed})` }); }
        else cp.recordDone({ id, serial: a.standard, status: r.code === 0 ? 'pass' : 'fail', durMs: Date.now() - tVideo });
      }
    }
  }
  clearInterval(supTimer);
  keep.stop();
  cp.final();
  notRun = [...new Set(notRun)];
  const cpStopped = cp.stopped();
  const budgetOut = budget.expired() && notRun.length > 0 && !cpStopped && !ff.tripped;
  const stopWhy = cpStopped ? 'checkpoint MISS' : ff.tripped ? 'fail-fast' : budgetOut ? 'hết ngân sách' : 'bị dừng';
  if (notRun.length) {
    console.error(`CHƯA CHẠY (${stopWhy}): ${notRun.length} kịch bản: ${notRun.join(', ')}`);
  }
  progress.setNote(notRun.length ? `${stopWhy}: ${notRun.length} kịch bản chưa chạy` : null);
  progress.end({ notRunIds: notRun });
  const wallS = (Date.now() - t0) / 1000;
  console.log(`Tổng thời gian tường: ${wallS.toFixed(0)}s; exit codes: ${JSON.stringify(codes)}`);
  // Sổ cái lượt này: kịch bản có kết quả MỚI (mtime >= t0) ở bất kỳ thư mục nguồn nào = đã chạy; kịch bản bị kill/không có kết quả mới = chưa chạy (không ghi PASS giả).
  const ranIds = runList.map((x) => x.id).filter((id) => {
    if (notRun.includes(id)) return false;
    if (ledger.video[id]?.runIndex === runIdx) return true;
    return srcDirs().some((d) => { try { return fs.statSync(path.join(d, 'results', `${id}.json`)).mtimeMs >= t0; } catch { return false; } });
  });
  for (const id of ranIds) for (const d of srcDirs()) stampResult(d, id, { runIndex: runIdx, fingerprintId: fp.id, sinceMs: t0 });
  Object.assign(entry, { endedAt: new Date().toISOString(), wallMs: Date.now() - t0, ranIds, notRun });
  saveRuns(mergedDir, ledger);
  const s = mergeAll(notRun.length ? { reason: cpStopped ? 'CHECKPOINT MISS: wave dừng để điều tra (xem checkpoint-miss.json)' : ff.tripped ? `FAIL-FAST: dừng sau lỗi đầu tiên (${ff.trigger.id} -> ${ff.trigger.status}); điều tra rồi --resume` : budgetOut ? `HẾT NGÂN SÁCH wave (${fmtDur(bud.ms)}, ${bud.source})` : 'wave bị dừng (máy mất/watchdog)', notRun, interrupted } : null, reportExtra(fp));
  // Lệnh chạy tiếp: tính trên kết quả HIỆN CÓ (PASS giữ, còn lại = chưa chạy + lỗi).
  const prior2 = loadPrior(srcDirs(), mergedDir);
  const after = planResume({ list, prior: prior2.byId, infraIds: prior2.infraIds, ledger, currentFpId: fp.id });
  const resumeCommand = buildResumeCommand({ devices: a.devices, wave: a.wave, out: a.out === path.join(REPO_ROOT, '.qa-out') ? null : a.out, tag: a.tag, only: a.only, ids: a.ids, standard: a.standard, parallelAll: a.parallelAll });
  if (cpStopped) {
    cp.finalizeMiss({ notRun, rerunCommand: resumeCommand, keptPass: after.keep.length, resumeRuns: after.toRun.length });
    entry.exit = CHECKPOINT_MISS_EXIT; saveRuns(mergedDir, ledger);
    process.exit(CHECKPOINT_MISS_EXIT);
  }
  if (after.toRun.length) console.error(`CÒN ${after.toRun.length} kịch bản chưa PASS/chưa chạy (giữ ${after.keep.length} PASS). Sau khi điều tra + sửa, chạy tiếp (KHÔNG chạy lại từ đầu):\n  ${resumeCommand}`);
  const lostCode = Object.values(codes).includes(4);
  const exitCode = lostCode ? 4 : s.fail ? 1 : budgetOut ? 5 : notRun.length ? 4 : s.infra ? 3 : 0;
  entry.exit = exitCode; saveRuns(mergedDir, ledger);
  process.exit(exitCode);
}

if (process.argv[1] && process.argv[1].endsWith('parallel.mjs')) await main();
