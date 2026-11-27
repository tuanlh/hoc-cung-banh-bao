// Chạy kịch bản QA: catalog -> `maestro test` (thao tác + takeScreenshot) -> hook -> đo (maestro hierarchy, logcat QA_EVT,
// screencap) -> checks R1–R15 -> .qa-out/<wave>/{results,sheets,report.md,summary.json}.
//
// Dùng:
//   node tools/qa/snap.mjs --tag smoke --wave smoke        (qa:smoke)
//   node tools/qa/snap.mjs --tag per-wave --wave W3        (qa:wave W3)
//   node tools/qa/snap.mjs --tag final --wave final        (qa:final)
//   node tools/qa/snap.mjs --by-id <id> [id...]            (qa:scenario <id>)
//   Đo giữa lúc chơi (mid-*): TUẦN TỰ, không chạy song song với `maestro test` (uiautomator/hierarchy song song làm driver bị "Killed").
//   Với mỗi bước `snap-mid ... step: mid-X` trong flow: pm clear -> chạy flow CẮT tới ngay sau ảnh mid-X (Maestro thoát, app giữ nguyên
//   trạng thái) -> `maestro hierarchy` + screencap -> R1–R5,R7. Cuối cùng pm clear + flow ĐẦY ĐỦ (snap-mid đổi thành shot, không giữ 6s).
//   node tools/qa/snap.mjs --update-baseline --scenario <id> --reason "<lý do>"   (qa:baseline: chụp lại rồi ghi đè baseline + CHANGELOG)
//   Tuỳ chọn: --shard i/N (i 1-based; chia đều danh sách đã chọn)  --no-mid (bỏ đo giữa lúc chơi)  --only <chuỗi con của id>  --device <serial>  --out <dir>  --list (chỉ liệt kê)  --no-clear (không pm clear)
//   --scenario-timeout <phút> (GHI ĐÈ timeout động; mặc định timeout = max(300s, 3 x trung vị lịch sử/ước lượng), trần 15 phút; hoặc env QA_SCENARIO_TIMEOUT_MIN)
//   Stall watchdog: không có log/ảnh mới của maestro trong QA_STALL_MS (mặc định 180s; session-lock 420s) -> kill, failClass 'stall', retry 1 lần.
//   Thiết bị mất giữa wave: chờ lại 60s, vẫn mất -> DỪNG wave (exit 4), không ghi kết quả cho kịch bản chưa chạy. Lỗi thiết bị -> status `infra-error` (thử lại 1 lần, exit 3).
//   Kết quả lần chạy trước trong cùng thư mục wave được GIỮ và gộp vào report/summary (theo id).
//   Chạy lại kịch bản vào đúng wave có sẵn: --wave <tên> --only <id[,id...]> (hoặc --by-id <id...> --wave <tên>). Tên wave sai định dạng / cờ lạ -> lỗi (exit 2), không rơi vào adhoc. --help in hướng dẫn.
//   Giữ máy thức (Windows): bật SetThreadExecutionState trong lúc chạy; tắt bằng --no-keep-awake hoặc QA_KEEP_AWAKE=0.
//   Retry: infra (gồm host ngủ, DeviceServerDied) và timeout thật được chạy lại (<=2 lần chạy/kịch bản, <=15% số kịch bản/wave); --no-retry tắt, --retry-budget <n> đặt trần tuyệt đối.
//   Trước retry: adb forward --remove-all + force-stop driver Maestro. Bằng chứng mỗi lượt lỗi: <wave>/evidence/<id>/attempt-N/ ; results/<id>.attempt-N.json là từng lượt, results/<id>.json là lượt cuối kèm attempts[].
import fs from 'node:fs';
import path from 'node:path';
import { stallMs, pickDevice, runAsync, pmClear, clearLogcat, readQaEvents, screencap, withDisplayProfile, ensureDevice, QaTimeoutError, MAESTRO_TEST_TIMEOUT_MS, REPO_ROOT, APP_ID, createSuspendMonitor, getLastResumeAt, cleanMaestroDriver, healAdbServer } from './env.mjs';
import { captureFailureEvidence } from './lib/evidence.mjs';
import { startKeepAwake, keepAwakeEnabled } from './lib/keepAwake.mjs';
import { estimateDuration, isValidDurationRecord, pickDurations, effectiveTimeout } from './lib/schedule.mjs';
import { loadCatalog, QA_DIR, walk, scenarioHasCountGame, expectTargets, expectLessonEnd } from './lib/catalog.mjs';
import { getHierarchy, getHierarchyAdb, getDensity, findFiles, sleep } from './lib/device.mjs';
import { runChecks } from './checks/index.mjs';
import { applyExpect } from './checks/expect.mjs';
import { checkR15, readPng } from './checks/pixel.mjs';
import { HOOKS } from './drag.mjs';
import { makeSheets } from './sheet.mjs';
import { writeReport } from './report.mjs';
import { waveLiveness } from './lib/resume.mjs';
import { validateBaselineArgs, updateBaselines } from './baseline.mjs';
import textLib from './lib/text.cjs';
import timingLib from './lib/timing.cjs';
import events from './lib/events.cjs';

const { createTiming, mayOverwrite, INFRA_PATTERNS, classifyAttempt, createRetryBudget, RESUME_GRACE_MS } = timingLib;

const KNOWN_FLAGS = ['--tag', '--wave', '--by-id', '--scenario', '--update-baseline', '--reason', '--only', '--device', '--out', '--list', '--no-clear', '--no-mid', '--shard',
  '--scenario-timeout', '--no-keep-awake', '--no-retry', '--retry-budget', '--help'];
const WAVE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const USAGE = `Dùng: node tools/qa/snap.mjs [--tag T | --by-id <id...> | --only <id[,id]>] [--wave <tên>] [--device <serial>] [--out <dir>] [--shard i/N]
  [--no-mid] [--no-clear] [--list] [--scenario-timeout <phút>] [--no-keep-awake] [--no-retry] [--retry-budget <n>] [--update-baseline --scenario <id> --reason "..."]
Chạy lại vào wave có sẵn: --wave <tên> --only <id[,id]>. Tên wave: chữ/số/._- (không bắt đầu bằng '-').`;

/** Tên wave hợp lệ: chữ/số/._- , không bắt đầu bằng '-' (vd '--help' bị từ chối). Trả tên hoặc ném lỗi. */
export function validateWaveName(name) {
  if (typeof name !== 'string' || !WAVE_NAME_RE.test(name)) throw new Error(`Tên wave không hợp lệ: ${JSON.stringify(name)} (chỉ chữ/số/._-, không bắt đầu bằng '-').`);
  return name;
}

export function parseArgs(argv) {
  const a = { tag: null, wave: null, ids: [], only: null, device: undefined, out: path.join(REPO_ROOT, '.qa-out'), list: false, clear: true, mid: true, byId: false, pos: [],
    keepAwake: true, retry: true, retryBudget: undefined, help: false,
    scenarioTimeoutMin: Number(process.env.QA_SCENARIO_TIMEOUT_MIN) || MAESTRO_TEST_TIMEOUT_MS / 60_000,
    timeoutExplicit: Number(process.env.QA_SCENARIO_TIMEOUT_MIN) > 0 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const val = () => {
      const v = argv[++i];
      if (v === undefined || (k !== '--reason' && String(v).startsWith('--'))) throw new Error(`${k} thiếu giá trị (nhận: ${v === undefined ? '(hết tham số)' : v})`);
      return v;
    };
    if (k === '-h') { a.help = true; continue; }
    if (k.startsWith('--') && !KNOWN_FLAGS.includes(k)) throw new Error(`Cờ không hợp lệ: ${k}. Cờ hợp lệ: ${KNOWN_FLAGS.join(' ')}`);
    if (k === '--help') a.help = true;
    else if (k === '--tag') a.tag = val();
    else if (k === '--wave') a.wave = validateWaveName(val());
    else if (k === '--by-id' || k === '--scenario') a.byId = true;
    else if (k === '--update-baseline') a.updateBaseline = true;
    else if (k === '--reason') a.reason = val();
    else if (k === '--only') a.only = val();
    else if (k === '--device') a.device = val();
    else if (k === '--out') a.out = path.resolve(val());
    else if (k === '--list') a.list = true;
    else if (k === '--no-clear') a.clear = false;
    else if (k === '--no-mid') a.mid = false;
    else if (k === '--no-keep-awake') a.keepAwake = false;
    else if (k === '--no-retry') a.retry = false;
    else if (k === '--retry-budget') a.retryBudget = Math.max(0, Math.floor(Number(val())) || 0);
    else if (k === '--shard') a.shard = parseShard(val());
    else if (k === '--scenario-timeout') { const v = Number(val()); if (v > 0) { a.scenarioTimeoutMin = v; a.timeoutExplicit = true; } }
    else a.pos.push(k);
  }
  if (a.byId) a.ids = a.pos;
  else if (!a.wave && a.pos[0]) a.wave = validateWaveName(a.pos[0]);
  return a;
}

/** '2/3' -> {index:2,total:3} (index 1-based). */
export function parseShard(v) {
  const m = /^(\d+)\/(\d+)$/.exec(String(v ?? ''));
  if (!m || +m[1] < 1 || +m[2] < 1 || +m[1] > +m[2]) throw new Error(`--shard phải dạng i/N với 1<=i<=N (nhận: ${v})`);
  return { index: +m[1], total: +m[2] };
}

/**
 * Chia danh sách thành `total` shard cân bằng (LPT: nặng nhất vào shard nhẹ nhất), trả phần của shard `index` (1-based), giữ thứ tự gốc.
 * weight(s) = thời lượng đo được (ms) hoặc undefined; thiếu số đo -> ước lượng theo loại (estimateDuration), KHÔNG rơi về round-robin.
 * Kết quả không phụ thuộc thứ tự đầu vào.
 */
export function shardScenarios(list, { index, total }, weight = () => undefined) {
  const sorted = [...list].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const w = sorted.map((s) => { const x = weight(s); return Number.isFinite(x) ? x : estimateDuration(s); });
  const buckets = Array.from({ length: total }, () => ({ load: 0, ids: [] }));
  const order = sorted.map((s, i) => ({ s, w: w[i] })).sort((x, y) => y.w - x.w || (x.s.id < y.s.id ? -1 : 1));
  for (const o of order) {
    const b = buckets.reduce((m, c) => (c.load < m.load ? c : m), buckets[0]);
    b.load += o.w;
    b.ids.push(o.s.id);
  }
  const mine = new Set(buckets[index - 1].ids);
  return list.filter((s) => mine.has(s.id));
}

/** File kết quả từng lượt (results/<id>.attempt-N.json) — không phải kết quả chính. */
export const isAttemptFile = (name) => /\.attempt-\d+\.json$/.test(name);

/**
 * Thời lượng (ms) mỗi kịch bản từ results/*.json của mọi thư mục wave trong outDir: trung vị của 3 lượt hợp lệ GẦN NHẤT (theo mtime).
 * Loại lượt infra / flowOk:false / suspended / timeout / attempt>1 và lượt > 3x trung vị cùng loại; bỏ trùng bản gộp (id + startedAt).
 */
export function loadDurations(outDir) {
  if (!fs.existsSync(outDir)) return new Map();
  const recs = [];
  for (const w of fs.readdirSync(outDir, { withFileTypes: true })) {
    const rd = path.join(outDir, w.name, 'results');
    if (!w.isDirectory() || !fs.existsSync(rd)) continue;
    for (const f of fs.readdirSync(rd).filter((x) => x.endsWith('.json') && !isAttemptFile(x))) {
      try {
        const fp = path.join(rd, f);
        const r = JSON.parse(fs.readFileSync(fp, 'utf8'));
        if (isValidDurationRecord(r)) recs.push({ id: r.id, ms: r.timing.totalMs, mtime: fs.statSync(fp).mtimeMs, startedAt: r.timing.startedAt });
      } catch { /* bỏ file hỏng */ }
    }
  }
  return pickDurations(recs);
}

export function selectScenarios(all, a) {
  let l = all;
  if (a.ids.length) l = l.filter((s) => a.ids.includes(s.id));
  if (a.tag) l = l.filter((s) => s.tags.includes(a.tag));
  if (a.only) {
    // --only a,b: mỗi mục khớp đúng id nếu có id đó; không thì khớp chuỗi con (hành vi cũ)
    const items = a.only.split(',').map((x) => x.trim()).filter(Boolean);
    l = l.filter((s) => items.some((it) => s.id === it || (!all.some((x) => x.id === it) && s.id.includes(it))));
  }
  return l;
}

function allowlist() {
  const strings = [];
  for (const f of walk(path.join(REPO_ROOT, 'content'), ['.json'])) {
    try {
      textLib.collectContentStrings(JSON.parse(fs.readFileSync(f, 'utf8')), strings);
    } catch {
      /* bỏ file hỏng */
    }
  }
  return textLib.buildAllowlist(strings);
}

const shq = (s) => `"${String(s).replace(/"/g, '\\"')}"`;

/** Thay giá trị các khoá env trong header flow (trước dòng `---`) bằng giá trị của kịch bản. */
export function patchFlowEnv(text, envObj) {
  const i = text.search(/^---\s*$/m);
  if (i < 0) return text;
  let head = text.slice(0, i);
  for (const [k, v] of Object.entries(envObj)) {
    const q = `'${String(v).replace(/'/g, "''")}'`;
    head = head.replace(new RegExp(`^([ \\t]+${k}:).*$`, 'm'), `$1 ${q}`);
  }
  return head + text.slice(i);
}

/** Checks đo từ ảnh chụp (hierarchy + ảnh) ở giữa lúc chơi; R9–R15 là đo cả lượt nên không chạy ở đây. */
export const MID_RUBRIC = ['R1', 'R2', 'R3', 'R4', 'R5', 'R7'];

/** Tách flow thành {head, blocks}: head gồm cả dòng `---`, blocks là các lệnh cấp 0 (mỗi khối bắt đầu bằng `- `). */
export function splitFlow(text) {
  const m = /^---\s*$/m.exec(text);
  if (!m) return { head: text, blocks: [] };
  const cut = m.index + m[0].length;
  const body = text.slice(cut).replace(/^\r?\n/, '');
  return { head: text.slice(0, cut) + '\n', blocks: body.split(/^(?=- )/m).filter((b) => b.trim()) };
}

const SNAP_MID = /snap-mid\.yaml/;
const toShot = (t) => t.replace(/snap-mid\.yaml/g, 'shot.yaml');

/** Các điểm đo giữa lúc chơi: [{step, flowText}] — flowText là flow cắt tới (và gồm) ảnh mid-* đó. */
export function midPoints(text) {
  const { head, blocks } = splitFlow(text);
  const out = [];
  blocks.forEach((b, i) => {
    const m = SNAP_MID.test(b) && /step:\s*['"]?(mid-[\w-]+)/.exec(b);
    if (m) out.push({ step: m[1], flowText: head + [...blocks.slice(0, i), toShot(b)].join('') });
  });
  return out;
}

/** Đo một snapshot giữa lúc chơi: hierarchy + screencap (KHÔNG có maestro nào đang chạy). Vi phạm được gắn `step`. */
async function measureMid(s, ctx, dir, step, T) {
  const snap = { step, checks: [] };
  let nodes = null;
  try {
    nodes = T.timeSync('hierarchyMs', () => getHierarchy(ctx.serial).nodes);
  } catch {
    try {
      nodes = T.timeSync('hierarchyMs', () => getHierarchyAdb(ctx.serial).nodes); // dự phòng khi maestro hierarchy lỗi
    } catch (e2) {
      snap.hierarchyError = String(e2.message || e2);
    }
  }
  let png = null;
  try {
    const f = path.join(dir, 'measure', `${step}.png`);
    T.timeSync('screencapMs', () => screencap(ctx.serial, f));
    png = readPng(f);
  } catch {
    /* không chụp được */
  }
  const density = T.timeSync('densityMs', () => getDensity(ctx.serial));
  const checks = T.timeSync('checksMs', () => runChecks({
    rubric: s.rubric.filter((r) => MID_RUBRIC.includes(r)), nodes, density, png, allow: ctx.allow,
    maxLabels: scenarioHasCountGame(s) ? 10 : 4,
  }));
  snap.checks = checks.map((c) => ({ ...c, violations: (c.violations || []).map((v) => ({ step, ...v })) }));
  return snap;
}

/** Tiền tố serial cho file flow tạm (`.run-<serial>-<id>.yaml`) để nhiều máy chạy song song không va chạm. */
export const tmpTag = (ctx) => (ctx.serial ? `${String(ctx.serial).replace(/[^\w.-]/g, '_')}-` : '');

/** Flow có bước chờ đơn lẻ rất dài và im lặng (session-lock chờ màn Rest 300s): ngưỡng stall = chờ dài nhất + 120s. */
export const LONG_WAIT_STALL_MS = 420_000;
export function stallMsFor(s) {
  return /session-lock/.test(`${s?.id ?? ''} ${s?.flow ?? ''}`) ? Math.max(stallMs(), LONG_WAIT_STALL_MS) : stallMs();
}

/** Timeout hiệu lực của kịch bản: --scenario-timeout/env ghi đè; không thì max(300s, 3x trung vị lịch sử/ước lượng), trần 15 phút. */
export function timeoutOf(s, ctx) {
  const e = effectiveTimeout(s, ctx.durations, { overrideMs: ctx.timeoutOverrideMs ?? null });
  // session-lock chờ 300s im lặng chỉ để tới màn Rest: sàn 600s khi không bị --scenario-timeout ghi đè
  if (e.source !== 'override' && /session-lock/.test(`${s?.id ?? ''} ${s?.flow ?? ''}`) && e.ms < 600_000) return { ...e, ms: 600_000, source: `${e.source}+floor-session-lock` };
  return e;
}

const readLog = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');

/** Kết quả của một kịch bản lỗi do hạ tầng (không phải lỗi game). */
function infraResult(s, flowError, extra = {}) {
  return { id: s.id, flowOk: false, flowError, params: s.params ?? {}, checks: [], snapshots: [], shots: [], hooks: [], infra: true, status: 'infra-error', ...extra };
}

async function runScenario(s, ctx) {
  const T = createTiming((m) => console.log(`  ${m}`));
  const dir = path.join(ctx.waveDir, 'runs', s.id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  // Phát hiện host ngủ: tổng suspendedMs của monitor toàn wave trong lượt này, hoặc của các lần runAsync (lấy lớn hơn)
  ctx.monitor?.tick(); // ghi nhận khoảng treo của đoạn đồng bộ trước đó vào mốc, không tính cho lượt này
  const susp0 = ctx.monitor?.suspendedMs ?? 0;
  let runsSusp = 0;
  const noteRun = (rr) => { runsSusp += rr?.suspendedMs || 0; return rr; };
  const suspMs = () => { ctx.monitor?.tick(); return Math.max(ctx.monitor ? ctx.monitor.suspendedMs - susp0 : 0, runsSusp); };
  const resumedRecently = () => { const t = getLastResumeAt(); return t != null && Date.now() - t < RESUME_GRACE_MS; };
  const done = (r) => {
    r.timing = T.finish();
    const ms = suspMs();
    r.suspendedMs = ms;
    r.suspended = ms > 0;
    r.timing.suspendedMs = ms;
    r.resumedRecently = resumedRecently();
    return r;
  };
  if (ctx.profile !== s.profile) {
    T.log(`đặt profile màn hình ${s.profile}`);
    await T.time('profileMs', async () => {
      withDisplayProfile(ctx.serial, s.profile);
      ctx.profile = s.profile;
      await sleep(1500);
    });
  }
  const envObj = { scenarioId: s.id, ...(s.params ?? {}) };
  const envArgs = Object.entries(envObj).flatMap(([k, v]) => ['-e', shq(`${k}=${v}`)]);
  // Maestro 2.12.1: giá trị mặc định trong header `env:` của flow GHI ĐÈ `-e` => viết lại header trong bản sao tạm.
  const flowSrc = path.join(QA_DIR, s.flow);
  const flowDir = path.dirname(flowSrc); // bản sao tạm nằm cạnh flow gốc để đường dẫn tương đối (../_lib/...) còn đúng
  const patched = patchFlowEnv(fs.readFileSync(flowSrc, 'utf8'), envObj);
  const logFile = path.join(dir, 'maestro.log');
  const eff = timeoutOf(s, ctx);
  const res = { id: s.id, flowOk: false, flowError: '', params: s.params ?? {}, checks: [], snapshots: [], shots: [], hooks: [], timeoutMs: eff.ms, timeoutSource: eff.source };
  T.log(`timeout hiệu lực ${Math.round(eff.ms / 1000)}s (${eff.source}${eff.baseMs ? `, gốc ${Math.round(eff.baseMs / 1000)}s` : ''}); stall ${Math.round((ctx.stallMs ?? stallMsFor(s)) / 1000)}s`);
  const maestroOpts = { timeoutMs: eff.ms, stallMs: ctx.stallMs ?? stallMsFor(s) };
  const doClear = (why) => {
    if (!ctx.clear) return;
    T.log(`pm clear (${why})`);
    T.timeSync('pmClearMs', () => pmClear(ctx.serial));
  };

  // Pha 1 (tuần tự): mỗi điểm mid-* -> chạy flow cắt tới đó, rồi đo khi không còn maestro nào chạy.
  if (ctx.mid) {
    const tMid = Date.now();
    for (const mp of midPoints(patched)) {
      const mdir = path.join(ctx.waveDir, 'mid-runs', s.id, mp.step);
      fs.rmSync(mdir, { recursive: true, force: true });
      fs.mkdirSync(mdir, { recursive: true });
      doClear(`trước ${mp.step}`);
      const mflow = path.join(flowDir, `.run-${tmpTag(ctx)}${s.id}.${mp.step}.yaml`);
      fs.writeFileSync(mflow, mp.flowText);
      T.log(`maestro flow cắt tới ${mp.step}`);
      const mlog = path.join(mdir, 'maestro.log');
      const mr = noteRun(await T.time('midMaestroMs', () => runAsync('maestro', ['--device', ctx.serial, 'test', `--test-output-dir=${shq(mdir)}`, ...envArgs, shq(mflow)], { cwd: mdir, logFile: mlog, serial: ctx.serial, activityPaths: [mdir], ...maestroOpts })));
      fs.rmSync(mflow, { force: true });
      if (mr.code !== 0) {
        const text = readLog(mlog);
        const mcls = classifyAttempt({ flowOk: false, timedOut: mr.timedOut, stalled: mr.stalled, suspended: mr.suspended || suspMs() > 0, text });
        if (mcls.kind === 'stall') {
          T.add('midMs', Date.now() - tMid);
          return done({ ...res, stalled: true, killVerified: mr.killVerified, status: 'fail', failClass: 'stall', flowError: `[${mp.step}] STALL: ${text.slice(-1200)}` });
        }
        if (mcls.kind === 'infra') {
          res.snapshots.push({ step: mp.step, checks: [], flowError: 'lỗi hạ tầng khi chạy flow cắt' });
          T.add('midMs', Date.now() - tMid);
          return done({ ...res, infra: true, infraReason: mcls.reason, status: 'infra-error', flowError: `[${mp.step}] ${text.slice(-1500) || '(maestro.log rỗng)'}` });
        }
        res.snapshots.push({ step: mp.step, checks: [], flowError: mr.timedOut ? `flow cắt tới điểm đo bị timeout (${ctx.scenarioTimeoutMs}ms)` : 'flow cắt tới điểm đo bị lỗi (xem mid-runs/.../maestro.log)' });
        continue;
      }
      await sleep(500);
      T.log(`đo ${mp.step}`);
      res.snapshots.push(await T.time('midMeasureMs', () => measureMid(s, ctx, mdir, mp.step, T)));
    }
    T.add('midMs', Date.now() - tMid);
  }

  // Pha 2: lượt đầy đủ, sạch (pm clear + xoá logcat ngay trước khi chạy => R9–R12 chỉ thấy sự kiện của lượt này).
  doClear('trước lượt đầy đủ');
  T.timeSync('logcatMs', () => clearLogcat(ctx.serial));
  const flow = path.join(flowDir, `.run-${tmpTag(ctx)}${s.id}.yaml`);
  fs.writeFileSync(flow, toShot(patched));
  T.log('maestro flow đầy đủ');
  const r = noteRun(await T.time('maestroMs', () => runAsync('maestro', ['--device', ctx.serial, 'test', `--test-output-dir=${shq(dir)}`, ...envArgs, shq(flow)], { cwd: dir, logFile, serial: ctx.serial, activityPaths: [dir], ...maestroOpts })));
  fs.rmSync(flow, { force: true });
  const flowOk = r.code === 0;
  res.flowOk = flowOk;
  if (!flowOk) {
    const text = readLog(logFile);
    res.flowError = text.slice(-1500);
    if (r.timedOut) { res.timedOut = true; res.killVerified = r.killVerified; }
    if (r.stalled) { res.stalled = true; res.killVerified = r.killVerified; }
    const cls = classifyAttempt({ flowOk, timedOut: r.timedOut, stalled: r.stalled, suspended: r.suspended || suspMs() > 0, text });
    if (cls.kind === 'stall') return done({ ...res, status: 'fail', failClass: 'stall' }); // thu bằng chứng + retry 1 lần ở runWithRetries
    if (cls.kind === 'infra') {
      return done({ ...res, infra: true, infraReason: cls.reason, status: 'infra-error', flowError: res.flowError || '(maestro.log rỗng: maestro không chạy được, thường do thiết bị mất)' });
    }
    if (cls.kind === 'timeout') return done({ ...res, status: 'fail', failClass: 'timeout' }); // thu bằng chứng + retry 1 lần ở runWithRetries
  }

  if (flowOk) {
    await T.time('dragHookMs', async () => {
      for (const h of s.after ?? []) {
        T.log(`hook ${h}`);
        const fn = HOOKS[h];
        res.hooks.push({ hook: h, ok: fn ? await fn(ctx.serial) : false });
      }
    });
  }

  // Đo trạng thái cuối (kể cả khi flow lỗi, để chẩn đoán)
  T.log('đo trạng thái cuối');
  let nodes = null;
  try {
    nodes = T.timeSync('hierarchyMs', () => getHierarchy(ctx.serial).nodes);
  } catch (e) {
    res.hierarchyError = String(e.message || e);
  }
  if (res.hierarchyError && classifyAttempt({ flowOk, hierarchyError: res.hierarchyError }).kind === 'infra') {
    return done({ ...res, infra: true, infraReason: 'hierarchy-no-json', status: 'infra-error', flowError: res.flowError || res.hierarchyError });
  }
  const finalPng = path.join(dir, `${s.id}__final.png`);
  let png = null;
  try {
    T.timeSync('screencapMs', () => screencap(ctx.serial, finalPng));
    png = readPng(finalPng);
  } catch {
    /* không chụp được */
  }
  const density = T.timeSync('densityMs', () => getDensity(ctx.serial));
  const evs = T.timeSync('logcatMs', () => events.parseQaEvents(readQaEvents(ctx.serial)));
  // Lưu sự kiện thô (UTF-8) để tools/qa/durations.mjs đo thời lượng bài (T131) và để chẩn đoán sau; lỗi ghi không làm hỏng lượt.
  try {
    fs.writeFileSync(path.join(dir, 'qa-events.json'), JSON.stringify({ scenarioId: s.id, events: evs }) + '\n', 'utf8');
  } catch {
    /* bỏ qua */
  }
  T.log('chạy checks');
  const tChecks = Date.now();
  res.checks.push(
    ...runChecks({ rubric: s.rubric, nodes, density, png, allow: ctx.allow, events: evs, scale: s.params?.time ?? 1, maxLabels: scenarioHasCountGame(s) ? 10 : 4, expectLessonEnd: expectLessonEnd(s) }),
  );

  // R15 cho từng step baseline
  if (s.rubric.includes('R15') || s.baseline.length) {
    for (const step of s.baseline.length ? s.baseline : ['final']) {
      const name = `${s.id}__${step}.png`;
      const actual = findFiles(dir, new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`))[0];
      const base = path.join(QA_DIR, 'baselines', name);
      if (!actual) {
        res.checks.push({ id: 'R15', pass: false, violations: [{ step, reason: 'không có ảnh để so' }], info: {} });
        continue;
      }
      fs.mkdirSync(path.join(dir, 'diff'), { recursive: true });
      const c = await checkR15(actual, base, path.join(dir, 'diff', name));
      res.checks.push({ ...c, info: { ...c.info, step } });
    }
  }
  res.shots = findFiles(dir, new RegExp(`^${s.id}__.*\\.png$`)).sort();
  res.events = evs.length;

  // Tri-state R2/R3/R5/R7: kịch bản khai có mục tiêu mà mọi phép đo (cuối + mid-*) đều 0 => FAIL.
  applyExpect(expectTargets(s), [res.checks, ...res.snapshots.map((sn) => sn.checks)]);
  T.add('checksMs', Date.now() - tChecks);

  const midBad = res.snapshots.some((sn) => sn.checks.some((c) => c.pass === false));
  const failed = !flowOk || res.hooks.some((h) => !h.ok) || midBad || res.checks.some((c) => c.pass === false && c.id !== 'R15');
  const r15bad = res.checks.some((c) => c.id === 'R15' && c.pass === false);
  res.status = failed ? 'fail' : r15bad ? 'review' : 'pass';
  if (failed && suspMs() > 0) return done({ ...res, infra: true, infraReason: 'suspended', status: 'infra-error', flowError: res.flowError || 'host ngủ trong lượt chạy; kết quả không đáng tin' });
  return done(res);
}

/** Chạy một lượt; lỗi hết giờ / lỗi adb do thiết bị được đổi thành kết quả infra-error thay vì làm sập cả wave. */
export async function attempt(s, ctx) {
  try {
    return await runScenario(s, ctx);
  } catch (e) {
    const msg = String(e?.message || e);
    if (e instanceof QaTimeoutError || INFRA_PATTERNS.some((re) => re.test(msg))) return infraResult(s, msg, { infraReason: 'exception' });
    throw e;
  }
}

/** Tóm tắt một lượt để ghi vào attempts[] của results/<id>.json. */
export function summarizeAttempt(r, n) {
  return {
    attempt: n, status: r.status, failClass: r.failClass ?? (r.infra ? 'infra' : undefined), infraReason: r.infraReason, flowOk: r.flowOk,
    flowError: String(r.flowError || '').slice(-300), startedAt: r.timing?.startedAt, durationMs: r.timing?.totalMs,
    suspended: !!r.suspended, suspendedMs: r.suspendedMs || 0, timedOut: !!r.timedOut, stalled: !!r.stalled || undefined, timeoutMs: r.timeoutMs, killVerified: r.killVerified, evidenceDir: r.evidenceDir,
    retrySuppressed: r.retrySuppressed || undefined,
  };
}

/**
 * Chạy một kịch bản kèm retry có giới hạn (thuần theo deps, test được):
 *  - tối đa `maxRuns` (2) lần chạy; retry chỉ khi infra-error (gồm host ngủ, DeviceServerDied) hoặc timeout thật (failClass 'timeout'); fail game KHÔNG retry;
 *  - mỗi lượt lỗi: captureFn(s, r, n) thu bằng chứng TRƯỚC retry/FAIL (kèm maestro.log); trả {dir, foreground};
 *    lượt fail mà trong 120s sau khi thức app không ở foreground (ảnh launcher) -> đổi thành infra;
 *  - trước retry: cleanFn() (adb forward --remove-all + force-stop driver Maestro), ensureFn() (thiết bị còn sống? không -> lost);
 *  - vượt ngân sách retry của wave -> không retry, r.retrySuppressed=true.
 * Trả {result, lost}. result.attempts = tóm tắt từng lượt; lượt pass sau retry -> statusLabel 'PASS (flaky, attempt 2)'.
 */
export async function runWithRetries(s, deps) {
  const { attemptFn, budget, ensureFn = () => true, captureFn, cleanFn, saveAttemptFn, log = () => {}, baseAttempt = 0, maxRuns = budget?.maxRuns ?? 2, appId = APP_ID } = deps;
  const attempts = [];
  let r = null;
  for (let n = 1; n <= maxRuns; n++) {
    r = await attemptFn(s, n);
    r.attempt = n;
    const gn = baseAttempt + n;
    if (r.status === 'fail' || r.status === 'infra-error') {
      const ev = captureFn ? captureFn(s, r, gn) : null;
      if (ev?.dir) r.evidenceDir = ev.dir;
      if (r.status === 'fail' && r.failClass !== 'timeout' && r.failClass !== 'stall' && r.resumedRecently && ev?.foreground) {
        const cls = classifyAttempt({ flowOk: false, text: 'n/a', resumedRecently: true, foreground: ev.foreground, appId });
        if (cls.kind === 'infra') { r.infra = true; r.status = 'infra-error'; r.infraReason = cls.reason; }
      }
    }
    attempts.push(summarizeAttempt(r, n));
    saveAttemptFn?.(r, gn);
    const retryable = r.status === 'infra-error' || r.failClass === 'timeout' || r.failClass === 'stall';
    if (!retryable) break;
    if (!ensureFn()) return { result: null, lost: true, attempts, last: r };
    if (n >= maxRuns) break;
    if (!budget || !budget.tryConsume(s.id)) {
      r.retrySuppressed = true;
      attempts[attempts.length - 1].retrySuppressed = true;
      log(`  KHÔNG retry (vượt ngân sách retry của wave, hoặc --no-retry): ${s.id}`);
      break;
    }
    log(`  ${r.status === 'infra-error' ? `infra-error (${r.infraReason || String(r.flowError).split('\n').pop().slice(0, 100)})` : r.failClass === 'stall' ? 'stall (đứng im)' : 'timeout'} -> dọn driver rồi chạy lại 1 lần`);
    cleanFn?.();
  }
  r.attempts = attempts;
  return { result: r, lost: false, attempts };
}

/** Số lượt đã có của kịch bản trong wave (attempts[] của results/<id>.json hoặc file attempt-N) để đánh số tiếp, không ghi đè. */
export function priorAttemptCount(waveDir, id) {
  let n = 0;
  try { const p = JSON.parse(fs.readFileSync(path.join(waveDir, 'results', `${id}.json`), 'utf8')); n = p.attempts?.length ?? 1; } catch { /* chưa có */ }
  try {
    for (const f of fs.readdirSync(path.join(waveDir, 'results'))) {
      const m = new RegExp(`^${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.attempt-(\\d+)\\.json$`).exec(f);
      if (m) n = Math.max(n, +m[1]);
    }
  } catch { /* chưa có thư mục */ }
  return n;
}

/** Ghi results/<id>.attempt-N.json (một lượt, không kèm attempts[]). */
export function saveAttemptFile(waveDir, r, n) {
  const f = path.join(waveDir, 'results', `${r.id}.attempt-${n}.json`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const rest = { ...r };
  delete rest.attempts;
  fs.writeFileSync(f, JSON.stringify({ ...rest, attemptNumber: n }, null, 2));
}

/**
 * Ghi results/<id>.json (lượt cuối kèm attempts[]). Kết quả infra-error KHÔNG đè kết quả thật (pass/fail/review) cũ: ghi vào infra/<id>.json.
 * Khi đè kết quả cũ, attempts[] của kết quả cũ được giữ lại (đánh dấu priorRun) nên lần FAIL cũ không biến mất.
 * Trả true nếu đã ghi vào results/.
 */
export function saveResult(waveDir, r) {
  const f = path.join(waveDir, 'results', `${r.id}.json`);
  let prev;
  try { prev = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* chưa có */ }
  const ok = mayOverwrite(prev?.status, r.status);
  const target = ok ? f : path.join(waveDir, 'infra', `${r.id}.json`);
  if (ok && prev) {
    const old = prev.attempts?.length ? prev.attempts : [summarizeAttempt(prev, prev.attempt ?? 1)];
    r = { ...r, attempts: [...old.map((a) => ({ ...a, priorRun: true })), ...(r.attempts ?? [])] };
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(r, null, 2));
  return ok;
}

/** maestro.log của một kịch bản (lượt đầy đủ + các lượt cắt mid-*) để chép vào thư mục bằng chứng. */
function evidenceLogs(waveDir, id) {
  const out = [{ src: path.join(waveDir, 'runs', id, 'maestro.log'), name: 'maestro.log' }];
  const md = path.join(waveDir, 'mid-runs', id);
  try { for (const st of fs.readdirSync(md)) out.push({ src: path.join(md, st, 'maestro.log'), name: `mid-${st}-maestro.log` }); } catch { /* không có mid */ }
  return out;
}

async function main() {
  let a;
  try {
    a = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`${e.message}\n${USAGE}`);
    process.exit(2);
  }
  if (a.help) { console.log(USAGE); return; }
  const catalog = loadCatalog();
  if (a.updateBaseline) {
    const errs = validateBaselineArgs(a, catalog);
    if (errs.length) {
      for (const e of errs) console.error(e);
      console.error('Dùng: npm run qa:baseline -- --scenario <id> --reason "<lý do>"');
      process.exit(2);
    }
  }
  let list = selectScenarios(catalog, a);
  if (a.shard && list.length) {
    const dur = loadDurations(a.out);
    list = shardScenarios(list, a.shard, (s) => dur.get(s.id));
    console.log(`Shard ${a.shard.index}/${a.shard.total}: ${list.length} kịch bản`);
  }
  if (!list.length) {
    console.error('Không có kịch bản nào khớp (--tag/--by-id/--only).');
    process.exit(2);
  }
  if (a.list) {
    for (const s of list) console.log(`${s.id}\t${s.profile}\t${s.flow}`);
    console.log(`(${list.length} kịch bản)`);
    return;
  }
  const wave = a.wave || a.tag || 'adhoc';
  const waveDir = path.join(a.out, wave);
  const live = waveLiveness(waveDir); // wave do qa:parallel đang chạy (progress.json còn sống) -> không chạy đè lên thư mục wave gộp
  if (live.alive) { console.error(`TỪ CHỐI: wave "${wave}" đang chạy bởi qa:parallel (${live.reason}); dùng --wave khác hoặc chờ nó xong.`); process.exit(2); }
  const serial = pickDevice(a.device);
  const keep = startKeepAwake({ enabled: a.keepAwake && keepAwakeEnabled(process.argv.slice(2)) });
  const monitor = createSuspendMonitor();
  const ctx = { serial, waveDir, profile: null, clear: a.clear, mid: a.mid, allow: allowlist(), scenarioTimeoutMs: a.scenarioTimeoutMin * 60_000, monitor,
    timeoutOverrideMs: a.timeoutExplicit ? a.scenarioTimeoutMin * 60_000 : null, durations: loadDurations(a.out) };
  const results = [];
  const sorted = [...list].sort((x, y) => x.profile.localeCompare(y.profile));
  const budget = createRetryBudget({ total: sorted.length, limit: !a.retry ? 0 : a.retryBudget });
  const waveStart = Date.now();
  let aborted = null;
  const lost = (ids, interrupted) => ({ reason: `Thiết bị ${serial} mất (adb get-state != device) và không quay lại sau 60s`, notRun: ids, interrupted });
  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    if (!ensureDevice(serial)) {
      aborted = lost(sorted.slice(i).map((x) => x.id));
      break;
    }
    console.log(`> ${s.id}`);
    const { result: r, lost: gone } = await runWithRetries(s, {
      attemptFn: (sc) => { ctx.profile = null; return attempt(sc, ctx); }, // thiết bị có thể đã khởi động lại: đặt lại profile màn hình mỗi lượt
      budget,
      ensureFn: () => ensureDevice(serial),
      cleanFn: () => { cleanMaestroDriver(serial); healAdbServer(serial); },
      captureFn: (sc, rr, n) => {
        const dir = path.join(waveDir, 'evidence', sc.id, `attempt-${n}`);
        const ev = captureFailureEvidence(serial, dir, { logFiles: evidenceLogs(waveDir, sc.id) });
        return { ...ev, dir: path.relative(waveDir, dir).replace(/\\/g, '/') };
      },
      saveAttemptFn: (rr, n) => { rr.device = serial; saveAttemptFile(waveDir, rr, n); },
      log: (m) => console.log(m),
      baseAttempt: priorAttemptCount(waveDir, s.id),
    });
    if (gone) {
      aborted = lost(sorted.slice(i + 1).map((x) => x.id), s.id);
      break;
    }
    r.device = serial;
    results.push(r);
    saveResult(waveDir, r);
    console.log(`  => ${timingLib.statusLabel(r)}${r.timing ? ` (${(r.timing.totalMs / 1000).toFixed(1)}s)` : ''}`);
    if (a.updateBaseline) {
      if (!r.flowOk) {
        console.error('Flow lỗi: KHÔNG cập nhật baseline.');
      } else {
        const rdir = path.join(waveDir, 'runs', s.id);
        const { updated, missing } = updateBaselines(s, a.reason, (name) =>
          findFiles(rdir, new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`))[0]);
        for (const n of updated) console.log(`  baseline cập nhật: tests/qa/baselines/${n}`);
        if (missing.length) console.error(`  thiếu ảnh actual cho step: ${missing.join(', ')}`);
        if (updated.length) console.log('  Đã ghi tests/qa/CHANGELOG.md.');
        else console.error('  Không có baseline nào được cập nhật (kịch bản không khai baseline/R15?).');
      }
    }
  }
  monitor.stop();
  keep.stop();
  const waveMs = Date.now() - waveStart;
  const shots = results.flatMap((r) => r.shots);
  const sheets = shots.length ? await makeSheets(shots, path.join(waveDir, 'sheets')) : [];
  const retry = { cap: budget.cap, used: budget.used, suppressed: budget.suppressed };
  const sum = writeReport(waveDir, results, { wave, device: serial, sheets, waveMs, aborted, retry, suspendedMs: monitor.suspendedMs, keepAwake: keep.active });
  if (budget.suppressed.length) console.error(`CẢNH BÁO: vượt ngân sách retry (${budget.cap}); không retry: ${budget.suppressed.join(', ')}`);
  const failN = results.filter((r) => r.status === 'fail').length;
  const infraN = results.filter((r) => r.status === 'infra-error').length;
  console.log(`Báo cáo: ${path.join(waveDir, 'report.md')}  (lần này ${results.length}: FAIL ${failN}, infra-error ${infraN}; thư mục ${sum.total} kịch bản: FAIL ${sum.fail}, cần xem lại ${sum.review}) trong ${(waveMs / 1000).toFixed(0)}s`);
  if (aborted) {
    console.error(`WAVE BỊ DỪNG: ${aborted.reason}. Chưa chạy ${aborted.notRun.length} kịch bản (không ghi kết quả).`);
    process.exit(4);
  }
  process.exit(failN ? 1 : infraN ? 3 : 0);
}

if (process.argv[1] && process.argv[1].endsWith('snap.mjs')) await main();
