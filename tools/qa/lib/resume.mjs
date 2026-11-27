// Chạy tiếp (resume) một wave QA đã dừng giữa chừng (checkpoint MISS / hết ngân sách / máy mất): KHÔNG chạy lại từ đầu.
// Phần lớn là hàm thuần (test được). Trạng thái lưu trong thư mục wave `<out>/<wave>/`:
//   run-args.json  tham số gốc của lượt gần nhất (để `--resume` không cần gõ lại)
//   runs.json      sổ cái các lượt: {runs:[{n, startedAt, endedAt, wallMs, fingerprint, devices, standard, plannedIds, rerunIds, ranIds, notRun}], video:{id:{status,runIndex,runFingerprint}}}
//   results/<id>.json được đóng dấu `runIndex` + `runFingerprint` (lượt nào, bản app nào) khi một lượt chạy xong kịch bản đó.
// Quy tắc: kịch bản có kết quả HỢP LỆ (status pass, kể cả PASS flaky) thì GIỮ NGUYÊN; còn lại (chưa chạy, fail/review, infra-error) thì chạy lại.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { adb, APP_ID } from '../env.mjs';
import { mergeWaveDirs } from '../report.mjs';
import { PROGRESS_FILE } from './progress.mjs';

export const RUN_ARGS_FILE = 'run-args.json';
export const RUNS_FILE = 'runs.json';
/** progress.json quá cũ chừng này thì coi tiến trình là đã chết dù pid còn (pid có thể bị tái sử dụng). */
export const LIVE_MAX_AGE_MS = 15 * 60_000;

const readJson = (f, fb = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } };
const writeJson = (f, o) => { try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2)); } catch { /* không ghi được: bỏ qua */ } };

// ---------- run-args.json / runs.json ----------
const ARG_KEYS = ['devices', 'tag', 'only', 'ids', 'standard', 'parallelAll', 'out', 'mid', 'timeoutMin', 'static', 'keepAwake', 'checkpointMin', 'noCheckpoint', 'onMiss', 'failFast'];

export function serializeArgs(a) {
  const o = { savedAt: new Date().toISOString(), wave: a.wave };
  for (const k of ARG_KEYS) o[k] = a[k];
  return o;
}
export const saveRunArgs = (waveDir, a) => writeJson(path.join(waveDir, RUN_ARGS_FILE), serializeArgs(a));
export const loadRunArgs = (waveDir) => readJson(path.join(waveDir, RUN_ARGS_FILE));

/**
 * Điền tham số còn thiếu của lệnh `--resume` từ run-args.json. Tham số gõ rõ (a.explicit) luôn thắng.
 * Bộ lọc kịch bản (tag/only/ids) được coi là một khối: nếu người dùng gõ bất kỳ cái nào thì không lấy bộ lọc cũ.
 * --budget-min KHÔNG kế thừa (ngân sách tính riêng cho phần còn lại của mỗi lượt).
 */
export function applyResumeArgs(a, saved) {
  if (!saved) return { ...a, usedSaved: false };
  const ex = a.explicit instanceof Set ? a.explicit : new Set(a.explicit ?? []);
  const out = { ...a, usedSaved: true };
  const filterGiven = ex.has('tag') || ex.has('only') || ex.has('ids');
  if (!ex.has('devices') && saved.devices?.length) out.devices = [...saved.devices];
  if (!filterGiven) { out.tag = saved.tag ?? null; out.only = saved.only ?? null; out.ids = [...(saved.ids ?? [])]; }
  for (const k of ['parallelAll', 'mid', 'timeoutMin', 'static', 'keepAwake', 'checkpointMin', 'noCheckpoint', 'onMiss', 'failFast']) {
    if (!ex.has(k) && saved[k] !== undefined) out[k] = saved[k];
  }
  if (!ex.has('standard')) out.standard = saved.standard && out.devices.includes(saved.standard) ? saved.standard : out.devices[0];
  return out;
}

export const emptyLedger = () => ({ runs: [], video: {} });
export function loadRuns(waveDir) {
  const j = readJson(path.join(waveDir, RUNS_FILE));
  return j && Array.isArray(j.runs) ? { runs: j.runs, video: j.video ?? {} } : emptyLedger();
}
export const saveRuns = (waveDir, ledger) => writeJson(path.join(waveDir, RUNS_FILE), ledger);

/** Số thứ tự lượt kế tiếp: tiếp sau lượt lớn nhất trong sổ cái; wave cũ chưa có sổ cái nhưng đã có kết quả thì kết quả đó là lượt 1 ngầm định. */
export const nextRunIndex = (ledger, hasPriorResults = false) => Math.max(0, ...ledger.runs.map((r) => r.n), hasPriorResults ? 1 : 0) + 1;
/** Tổng thời gian tường cộng dồn các lượt (lượt chưa kết thúc/không đo được = 0). */
export const cumulativeWallMs = (ledger) => ledger.runs.reduce((a, r) => a + (Number.isFinite(r.wallMs) ? r.wallMs : 0), 0);

// ---------- tiến trình cũ còn sống? ----------
export function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

/**
 * Wave đang có tiến trình chạy? Dựa vào progress.json: finished=false và (pid còn sống, progress cập nhật < 15 phút)
 * hoặc (progress cũ không có pid: cập nhật < 60 giây). Trả {alive, reason, pid, ageMs}.
 */
export function waveLiveness(waveDir, { now = Date.now(), pidAlive = isPidAlive, selfPid = process.pid } = {}) {
  const p = readJson(path.join(waveDir, PROGRESS_FILE));
  if (!p) return { alive: false, reason: 'chưa có progress.json', pid: null, ageMs: null };
  const ageMs = now - Date.parse(p.updatedAt);
  if (p.finished) return { alive: false, reason: 'lượt trước đã kết thúc', pid: p.pid ?? null, ageMs };
  if (p.pid == null) {
    const alive = Number.isFinite(ageMs) && ageMs < 60_000;
    return { alive, reason: alive ? `progress.json (không có pid) mới cập nhật ${Math.round(ageMs / 1000)}s trước` : 'progress.json cũ, không có pid', pid: null, ageMs };
  }
  if (p.pid === selfPid) return { alive: false, reason: 'pid là chính tiến trình này', pid: p.pid, ageMs };
  if (!pidAlive(p.pid)) return { alive: false, reason: `pid ${p.pid} đã chết`, pid: p.pid, ageMs };
  if (!Number.isFinite(ageMs) || ageMs > LIVE_MAX_AGE_MS) return { alive: false, reason: `pid ${p.pid} còn nhưng progress.json cũ ${Math.round(ageMs / 60_000)} phút (nghi tái sử dụng pid/treo)`, pid: p.pid, ageMs };
  return { alive: true, reason: `tiến trình pid ${p.pid} còn sống, progress cập nhật ${Math.round(ageMs / 1000)}s trước`, pid: p.pid, ageMs };
}

// ---------- dấu vân tay bản chạy ----------
export function parsePackageDump(text) {
  const vc = /versionCode=(\d+)/.exec(text || '');
  const lu = /lastUpdateTime=([^\r\n]+)/.exec(text || '');
  return vc || lu ? { versionCode: vc ? Number(vc[1]) : null, lastUpdateTime: lu ? lu[1].trim() : null } : null;
}
/** versionCode + lastUpdateTime của app đã cài trên máy (adb dumpsys package). null nếu lỗi/timeout. */
export function readAdbPackageInfo(serial) {
  try {
    const r = adb(serial, ['shell', 'dumpsys', 'package', APP_ID], { timeout: 15_000, throwOnTimeout: false });
    return r.code === 0 ? parsePackageDump(r.stdout) : null;
  } catch { return null; }
}
const sha8 = (s) => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 8);

/**
 * Dấu vân tay bản app. Ưu tiên: md5 bundle của lượt build gần nhất thành công (build-log.jsonl) > size+mtime APK > adb (versionCode+lastUpdateTime máy chuẩn).
 * id = null nếu không xác định (khi đó so sánh bị bỏ qua, không tự rerun). adbInfo: {serial: {versionCode,lastUpdateTime}|null}. catalog: hash git của scenarios.yaml.
 */
export function computeFingerprint({ buildLogPath = null, statFile = fs.statSync, readText = (f) => fs.readFileSync(f, 'utf8'), catalog = null, adbInfo = {}, standard = null } = {}) {
  let build = null;
  try {
    const lines = readText(buildLogPath).split(/\r?\n/).filter(Boolean);
    for (let i = lines.length - 1; i >= 0 && !build; i--) { try { const j = JSON.parse(lines[i]); if (j.code === 0) build = j; } catch { /* dòng hỏng */ } }
  } catch { /* chưa có build-log */ }
  let apk = null;
  if (build?.apk) { try { const st = statFile(build.apk); apk = { path: build.apk, mtimeMs: Math.round(st.mtimeMs), size: st.size }; } catch { /* APK không còn */ } }
  const std = adbInfo?.[standard] ?? Object.values(adbInfo ?? {}).find(Boolean) ?? null;
  let source = 'none';
  let key = null;
  if (build?.bundleMd5) { source = 'bundleMd5'; key = build.bundleMd5; }
  else if (apk) { source = 'apk'; key = `${apk.size}:${apk.mtimeMs}`; }
  else if (std) { source = 'adb'; key = `${std.versionCode}:${std.lastUpdateTime}`; }
  return { id: key ? sha8(key) : null, source, bundleMd5: build?.bundleMd5 ?? null, builtAt: build?.at ?? null, apk, adb: adbInfo ?? {}, catalog };
}

/** So hai dấu vân tay. unknown = một bên không xác định được bản app (bỏ qua so sánh app). */
export function compareFingerprints(prev, cur) {
  if (!prev || !cur) return { appChanged: false, catalogChanged: false, unknown: true };
  const unknown = !prev.id || !cur.id;
  return { appChanged: !unknown && prev.id !== cur.id, catalogChanged: !!prev.catalog && !!cur.catalog && prev.catalog !== cur.catalog, unknown };
}

/** Vân tay (id) của bản app đã chạy ra kết quả này: dấu trên kết quả, hoặc tra sổ cái theo runIndex. */
export const fingerprintOfResult = (r, ledger) => r?.runFingerprint ?? ledger?.runs?.find((x) => x.n === r?.runIndex)?.fingerprint?.id ?? null;

// ---------- kế hoạch resume ----------
export const isValidPass = (r) => !!r && r.status === 'pass';

/** Đọc kết quả có sẵn của wave: gộp thư mục wave gộp (base) + các thư mục shard; trùng id lấy lượt CHẠY SAU CÙNG. {byId, infraIds}. */
export function loadPrior(dirs, baseDir) {
  const m = mergeWaveDirs(dirs, { base: baseDir });
  const byId = new Map(m.results.map((r) => [r.id, r]));
  const infraIds = new Set();
  for (const d of [baseDir, ...dirs]) {
    try { for (const f of fs.readdirSync(path.join(d, 'infra'))) if (f.endsWith('.json') && !/\.attempt-\d+\.json$/.test(f)) infraIds.add(f.replace(/\.json$/, '')); } catch { /* không có */ }
  }
  return { byId, infraIds };
}

/**
 * Kế hoạch chạy tiếp (thuần). list: kịch bản được chọn ([{id}] hoặc id); prior: Map id->kết quả; ledger: sổ cái; currentFpId: id vân tay hiện tại.
 * rerun: id chạy lại có chủ ý dù đã PASS; rerunOlder: chạy lại mọi PASS có vân tay KHÁC bản hiện tại (vân tay không rõ thì không đụng).
 * Kịch bản bị --rerun ở lượt trước mà chưa kịp chạy (bị kill) được mang sang lượt này.
 * Trả {keep, toRun, notYet, failed, rerun, staleKept:[{id,fp}], unknownFp, line}. toRun theo thứ tự list.
 */
export function planResume({ list, prior, infraIds = new Set(), ledger = emptyLedger(), currentFpId = null, rerun = [], rerunOlder = false }) {
  const rerunSet = new Set(rerun);
  const last = ledger.runs.at(-1);
  const carry = new Set(last?.rerunIds ?? []);
  const keep = []; const toRun = []; const notYet = []; const failed = []; const rerunOut = []; const staleKept = []; const unknownFp = [];
  for (const s of list) {
    const id = typeof s === 'string' ? s : s.id;
    const r = prior.get(id) ?? (ledger.video?.[id] ? { id, ...ledger.video[id] } : null);
    if (!r) { toRun.push(id); (infraIds.has(id) ? failed : notYet).push(id); continue; }
    if (!isValidPass(r)) { toRun.push(id); failed.push(id); continue; }
    const fp = fingerprintOfResult(r, ledger);
    const stale = !!(fp && currentFpId && fp !== currentFpId);
    const carried = !!last && carry.has(id) && r.runIndex !== last.n;
    if (rerunSet.has(id) || (rerunOlder && stale) || carried) { toRun.push(id); rerunOut.push(id); continue; }
    keep.push(id);
    if (stale) staleKept.push({ id, fp });
    else if (!fp && currentFpId) unknownFp.push(id);
  }
  const line = `RESUME: giữ ${keep.length} PASS, chạy lại ${toRun.length} (chưa chạy ${notYet.length}, lỗi ${failed.length}${rerunOut.length ? `, chạy lại có chủ ý ${rerunOut.length}` : ''})`;
  return { keep, toRun, notYet, failed, rerun: rerunOut, staleKept, unknownFp, line };
}

/** Đóng dấu lượt + vân tay lên results/<id>.json nếu kết quả là MỚI (mtime >= sinceMs). Trả true nếu đã ghi. */
export function stampResult(dir, id, { runIndex, fingerprintId = null, sinceMs = null }) {
  const f = path.join(dir, 'results', `${id}.json`);
  try {
    const st = fs.statSync(f);
    if (sinceMs != null && st.mtimeMs < sinceMs) return false;
    const r = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (r.runIndex === runIndex) return false;
    r.runIndex = runIndex;
    r.runFingerprint = fingerprintId;
    fs.writeFileSync(f, JSON.stringify(r, null, 2));
    return true;
  } catch { return false; }
}

/** Dời bằng chứng của lượt trước (runs/<id>, mid-runs/<id>) sang <id>.<tag> trước khi chạy lại, vì snap xoá runs/<id> khi bắt đầu. Trả danh sách đường dẫn mới. */
export function archiveEvidence(dirs, ids, tag) {
  const moved = [];
  for (const d of dirs) for (const sub of ['runs', 'mid-runs']) for (const id of ids) {
    const src = path.join(d, sub, id);
    if (!fs.existsSync(src)) continue;
    let dst = path.join(d, sub, `${id}.${tag}`);
    for (let k = 1; fs.existsSync(dst); k++) dst = path.join(d, sub, `${id}.${tag}-${k}`);
    try { fs.renameSync(src, dst); moved.push(dst); } catch { /* đang bị khoá: bỏ qua */ }
  }
  return moved;
}

/** Các thư mục wave nguồn để gộp: <wave>-<serial> và <wave>-<serial>-serial cho mọi máy đã dùng (tham số hiện tại + sổ cái), cộng <wave>-video nếu có. Chỉ trả thư mục có results/. */
export function knownSourceDirs({ out, wave, devices = [], ledger = emptyLedger() }) {
  const serials = [...new Set([...devices, ...ledger.runs.flatMap((r) => r.devices ?? [])])];
  const cand = [...serials.map((s) => path.join(out, `${wave}-${s}`)), ...serials.map((s) => path.join(out, `${wave}-${s}-serial`))];
  return cand.filter((d) => fs.existsSync(path.join(d, 'results')));
}

/** Lệnh chạy tiếp in khi MISS: giữ nguyên bộ lọc gốc (tham số gốc cũng nằm trong run-args.json nên có thể gõ rút gọn). */
export function buildResumeCommand({ devices, wave, out = null, tag = null, only = null, ids = [], standard = null, parallelAll = false }) {
  const p = ['npm run qa:parallel --', '--devices', devices.join(','), '--wave', wave, '--resume'];
  if (out) p.push('--out', out);
  if (standard && standard !== devices[0]) p.push('--standard', standard);
  if (parallelAll) p.push('--parallel-all');
  if (tag) p.push('--tag', tag);
  if (only) p.push('--only', only);
  if (ids?.length) p.push(...ids);
  return p.join(' ');
}

/** Dữ liệu meta cho report.md/summary.json: các lượt, dấu vân tay, PASS ở bản cũ. */
export function buildResumeMeta({ ledger, fingerprint, results = [], plan = null }) {
  const staleById = {};
  for (const r of results) {
    if (!isValidPass(r)) continue;
    const fp = fingerprintOfResult(r, ledger);
    if (fp && fingerprint?.id && fp !== fingerprint.id) staleById[r.id] = fp;
  }
  return {
    current: ledger.runs.at(-1)?.n ?? 1,
    runs: ledger.runs.map((r) => ({ n: r.n, startedAt: r.startedAt, wallMs: r.wallMs ?? null, fingerprintId: r.fingerprint?.id ?? null, ranIds: r.ranIds ?? [], keptCount: r.keptIds?.length ?? 0 })),
    fingerprint: fingerprint ? { id: fingerprint.id, source: fingerprint.source, catalog: fingerprint.catalog } : null,
    staleById, wallMsTotal: cumulativeWallMs(ledger), plan: plan ? { keep: plan.keep.length, toRun: plan.toRun.length } : null,
  };
}
