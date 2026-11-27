// Checkpoint 5 phút cho wave QA: cứ QA_CHECKPOINT_MS (mặc định 5 phút) kiểm tra "có đạt tiến độ mong muốn trong cửa sổ đó không".
// Phần lớn là hàm thuần (test được); createCheckpointMonitor là vòng giám sát (đồng hồ/ghi file/in dòng tiêm được).
//   - Dòng in ra stdout bắt đầu bằng `CHECKPOINT ` (một dòng/lần, dễ lọc); khi MISS thêm `CHECKPOINT-MISS ...`.
//   - Ghi checkpoint-<n>.json trong thư mục wave; khi MISS ghi thêm checkpoint-miss.json (chẩn đoán sơ bộ + lệnh chạy lại).
//   - MISS = (a) tiến độ < ngưỡng, (b) có sự cố FAIL/timeout/stall/infra/máy mất trong cửa sổ, (c) cả cửa sổ không kịch bản nào xong
//     (ngoại lệ: mọi máy đang chạy kịch bản chưa vượt timeout động và chưa stall -> "đang chạy hợp lệ").
import fs from 'node:fs';
import path from 'node:path';
import { fmtDur } from './progress.mjs';

export const DEFAULT_CHECKPOINT_MS = 5 * 60_000;
/** Ngưỡng tiến độ mặc định (phần trăm): giây ước tính của kịch bản đã xong >= 60% (giây kỳ vọng đã trôi qua x số máy). */
export const DEFAULT_MIN_RATIO_PCT = 60;
/** Mã thoát khi wave bị dừng vì checkpoint MISS (--on-miss=stop). */
export const CHECKPOINT_MISS_EXIT = 6;
/** Loại sự cố làm MISS. 'retry' chỉ để thông tin. */
export const MISS_TYPES = new Set(['fail', 'timeout', 'stall', 'infra', 'device-lost']);
const DEFAULT_WEIGHT_MS = 90_000;

/**
 * Cấu hình checkpoint. Thứ tự: cờ --checkpoint-min (phút) > env QA_CHECKPOINT_MS > mặc định 5 phút.
 * Ngưỡng: env QA_CHECKPOINT_MIN_RATIO (phần trăm, mặc định 60). Chỉ tắt bằng cờ rõ ràng --no-checkpoint.
 * onMiss: 'stop' (mặc định) | 'warn'. Ném lỗi nếu giá trị sai.
 */
export function resolveCheckpointConfig({ flagMin = null, noCheckpoint = false, onMiss = null, env = process.env } = {}) {
  const pos = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) || Number(v) <= 0 ? null : Number(v));
  if (flagMin !== null && flagMin !== undefined && pos(flagMin) === null) throw new Error(`--checkpoint-min cần số phút > 0 (nhận: ${flagMin})`);
  if (onMiss !== null && !['stop', 'warn'].includes(onMiss)) throw new Error(`--on-miss chỉ nhận stop|warn (nhận: ${onMiss})`);
  const f = pos(flagMin);
  const intervalMs = f !== null ? f * 60_000 : pos(env.QA_CHECKPOINT_MS) ?? DEFAULT_CHECKPOINT_MS;
  const pct = pos(env.QA_CHECKPOINT_MIN_RATIO) ?? DEFAULT_MIN_RATIO_PCT;
  return { enabled: !noCheckpoint, intervalMs, minRatio: Math.min(1, pct / 100), onMiss: onMiss ?? 'stop' };
}

/**
 * Tiến độ kỳ vọng tại thời điểm hiện tại: doneMs = tổng ms ước tính của kịch bản đã xong;
 * expectedMs = thời gian trôi qua x số máy làm việc; đạt nếu doneMs >= minRatio x expectedMs.
 */
export function expectedProgress({ doneIds, weights, elapsedMs, workers, minRatio = DEFAULT_MIN_RATIO_PCT / 100 }) {
  const doneMs = [...doneIds].reduce((a, id) => a + (weights?.get?.(id) ?? DEFAULT_WEIGHT_MS), 0);
  const expectedMs = Math.max(0, elapsedMs) * Math.max(1, workers);
  const requiredMs = minRatio * expectedMs;
  return { doneMs, expectedMs, requiredMs, ratio: expectedMs > 0 ? doneMs / expectedMs : 1, minRatio, ok: doneMs >= requiredMs };
}

/** Máy đang chạy kịch bản mà chưa vượt timeout động và chưa stall -> hợp lệ. d = một mục của progress.snapshot().devices. */
export function isRunningValid(d) {
  if (!d?.scenario) return false;
  if (d.stalled) return false;
  return d.timeoutMs == null || d.runningMs <= d.timeoutMs;
}

/**
 * Đánh giá một checkpoint (thuần). Vào: elapsedMs, workers, doneIds, weights, remaining (kịch bản chưa xong),
 * windowCompleted (số kịch bản xong trong cửa sổ), incidents (sự cố trong cửa sổ, {type,id,serial,detail}), devices (snapshot.devices).
 * Ra: {verdict:'OK'|'MISS', reasons[], notes[], progress, validRunning, incidents}.
 */
export function evaluateCheckpoint({ elapsedMs, workers, doneIds, weights, remaining, windowCompleted, incidents = [], devices = {}, minRatio = DEFAULT_MIN_RATIO_PCT / 100 }) {
  const progress = expectedProgress({ doneIds, weights, elapsedMs, workers, minRatio });
  const entries = Object.entries(devices);
  const running = entries.filter(([, d]) => d.scenario);
  const liveStalls = entries.filter(([, d]) => d.scenario && d.stalled).map(([serial, d]) => ({ type: 'stall', serial, id: d.scenario, detail: `đang im lặng ${fmtDur(d.idleMs)}` }));
  const bad = [...incidents.filter((i) => MISS_TYPES.has(i.type)), ...liveStalls.filter((s) => !incidents.some((i) => i.type === 'stall' && i.id === s.id && i.serial === s.serial))];
  const finished = remaining <= 0;
  const noCompletion = windowCompleted === 0 && !finished;
  const validRunning = noCompletion && running.length > 0 && running.every(([, d]) => isRunningValid(d));
  const exempt = validRunning && bad.length === 0;
  const reasons = [];
  const notes = [];
  if (!finished && !exempt && !progress.ok) {
    reasons.push(`tiến độ thấp: ${Math.round(progress.doneMs / 1000)}s xong < ${Math.round(progress.minRatio * 100)}% x ${Math.round(progress.expectedMs / 1000)}s kỳ vọng (=${Math.round(progress.requiredMs / 1000)}s)`);
  }
  if (bad.length) reasons.push(`sự cố trong cửa sổ: ${bad.map((i) => `${i.type}${i.id ? ` ${i.id}` : ''}${i.serial ? `@${i.serial}` : ''}`).join(', ')}`);
  if (noCompletion && !exempt) {
    reasons.push(running.length
      ? 'không kịch bản nào hoàn thành trong cửa sổ và có máy quá timeout/stall'
      : 'không kịch bản nào hoàn thành trong cửa sổ và không máy nào đang chạy');
  }
  if (validRunning && exempt) notes.push(`đang chạy hợp lệ: ${running.map(([s, d]) => `${s}/${d.scenario} ${fmtDur(d.runningMs)} (timeout ${fmtDur(d.timeoutMs)})`).join('; ')}`);
  if (!finished && exempt && !progress.ok) notes.push('tiến độ thấp nhưng không có kịch bản nào kịp xong (bỏ qua vì đang chạy hợp lệ)');
  const retries = incidents.filter((i) => i.type === 'retry');
  if (retries.length) notes.push(`retry: ${retries.map((i) => i.id).join(', ')}`);
  return { verdict: reasons.length ? 'MISS' : 'OK', reasons, notes, progress, validRunning: exempt, incidents };
}

/** Một dòng CHECKPOINT (không xuống dòng). */
export function formatCheckpointLine({ n, wave, elapsedMs, done, total, evaluation: ev, devices, final = false, kept = 0 }) {
  const p = ev.progress;
  const devs = Object.entries(devices).map(([s, d]) => `${s}: ${d.state === 'dead' ? 'MẤT' : d.scenario ? `${d.scenario} ${fmtDur(d.runningMs)}${d.stalled ? ' STALL' : ''}` : 'rảnh'}`).join('; ');
  const sc = ev.incidents.filter((i) => MISS_TYPES.has(i.type)).length;
  return `CHECKPOINT #${n}${final ? ' (cuối)' : ''} wave=${wave} t=+${fmtDur(elapsedMs)} xong ${done}/${total}${kept > 0 ? ` (+${kept} PASS giữ từ lượt trước)` : ''} | tiến độ ${Math.round(p.doneMs / 1000)}s/${Math.round(p.expectedMs / 1000)}s kỳ vọng (${Math.round(p.ratio * 100)}% >= ${Math.round(p.minRatio * 100)}%) | sự cố ${sc}`
    + ` | ${ev.verdict}${ev.reasons.length ? `: ${ev.reasons.join('; ')}` : ev.validRunning ? ' (đang chạy hợp lệ)' : ''} | ${devs}`;
}

/** Chẩn đoán sơ bộ khi MISS: kịch bản chậm nhất, lỗi, thiết bị. */
export function diagnoseMiss({ devices = {}, incidents = [], completed = [], weights }) {
  const running = Object.entries(devices).filter(([, d]) => d.scenario).map(([serial, d]) => ({ serial, id: d.scenario, runningMs: d.runningMs, timeoutMs: d.timeoutMs, idleMs: d.idleMs, stalled: !!d.stalled }));
  const slowestRunning = running.sort((a, b) => b.runningMs - a.runningMs)[0] ?? null;
  const slowestDone = completed.filter((c) => c.durMs != null).map((c) => ({ id: c.id, serial: c.serial, durMs: c.durMs, estMs: weights?.get?.(c.id) ?? null }))
    .sort((a, b) => (b.durMs / (b.estMs || DEFAULT_WEIGHT_MS)) - (a.durMs / (a.estMs || DEFAULT_WEIGHT_MS)))[0] ?? null;
  const deviceIssues = Object.entries(devices).filter(([, d]) => d.state === 'dead' || d.state === 'suspect' || d.stalled).map(([serial, d]) => ({ serial, state: d.state, stalled: !!d.stalled, scenario: d.scenario }));
  return { slowestRunning, slowestDone, errors: incidents.filter((i) => MISS_TYPES.has(i.type)), deviceIssues };
}

/** Lệnh chạy lại phần chưa chạy (wave cũ giữ kết quả, báo cáo gộp theo id nên chạy lại cùng --wave). */
export function buildRerunCommand({ devices, wave, ids, out = null }) {
  return `npm run qa:parallel -- --devices ${devices.join(',')} --wave ${wave}${out ? ` --out ${out}` : ''}${ids.length ? ` ${ids.join(' ')}` : ''}`;
}

/** Đọc kết quả của một kịch bản trong thư mục wave của máy: {status, failClass, retried}. */
export function readResultInfo(waveDir, id) {
  for (const d of ['results', 'infra']) {
    try {
      const r = JSON.parse(fs.readFileSync(path.join(waveDir, d, `${id}.json`), 'utf8'));
      return { status: r.status ?? 'no-result', failClass: r.failClass ?? null, retried: (r.attempts || []).filter((x) => !x.priorRun).length > 1 };
    } catch { /* không có */ }
  }
  return { status: 'no-result', failClass: null, retried: false };
}

/** Monitor rỗng (--no-checkpoint / chế độ --static): mọi hàm là no-op, stopped() luôn false. */
export function createNullMonitor() {
  const noop = () => {};
  return { recordDone: noop, recordIncident: noop, stopped: () => false, missInfo: () => null, check: () => null, finalizeMiss: noop, start: noop, stop: noop, final: noop };
}

/**
 * Vòng giám sát. Tiêm: getSnapshot() (progress.snapshot), getWorkers(), now, log/errLog, timer, write(file, text).
 * API: recordDone / recordIncident / check / start / stop / final / stopped / finalizeMiss.
 */
export function createCheckpointMonitor({
  wave, dir = null, intervalMs = DEFAULT_CHECKPOINT_MS, minRatio = DEFAULT_MIN_RATIO_PCT / 100, onMiss = 'stop', total, weights = new Map(), startN = 0, kept = 0,
  getSnapshot, getWorkers = () => 1, now = Date.now, log = console.log, errLog = console.error,
  setTimer = setInterval, clearTimer = clearInterval, write = null,
}) {
  const writer = write ?? ((file, text) => {
    if (!dir) return;
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, file), text); } catch { /* không ghi được: bỏ qua */ }
  });
  const t0 = now();
  let lastAt = t0;
  let n = startN; // lượt resume đánh số tiếp (checkpoint-<n> không ghi đè lượt trước)
  let stopped = false;
  let miss = null;
  let timer = null;
  const done = []; // {id, serial, at, status, durMs}
  const incidents = []; // {type, id, serial, detail, at}
  const api = {
    recordDone({ id, serial, status, failClass = null, retried = false, durMs = null }) {
      const at = now();
      done.push({ id, serial, at, status, durMs });
      if (status === 'fail') incidents.push({ type: failClass === 'timeout' ? 'timeout' : failClass === 'stall' ? 'stall' : 'fail', id, serial, at, detail: failClass });
      else if (status === 'infra-error') incidents.push({ type: 'infra', id, serial, at });
      if (retried) incidents.push({ type: 'retry', id, serial, at });
    },
    recordIncident(type, { id = null, serial = null, detail = null } = {}) { incidents.push({ type, id, serial, detail, at: now() }); },
    stopped: () => stopped,
    missInfo: () => miss,
    check({ final = false } = {}) {
      const t = now();
      const snap = getSnapshot();
      const win = incidents.filter((i) => i.at > lastAt);
      const completedInWin = done.filter((d) => d.at > lastAt);
      const evaluation = evaluateCheckpoint({
        elapsedMs: t - t0, workers: getWorkers(), doneIds: done.map((d) => d.id), weights, remaining: total - done.length,
        windowCompleted: completedInWin.length, incidents: win, devices: snap.devices, minRatio,
      });
      n++;
      const rec = {
        n, final, wave, at: new Date(t).toISOString(), elapsedMs: t - t0, window: { from: new Date(lastAt).toISOString(), to: new Date(t).toISOString() },
        done: done.length, total, kept, windowCompleted: completedInWin.length, verdict: evaluation.verdict, reasons: evaluation.reasons, notes: evaluation.notes,
        validRunning: evaluation.validRunning, progress: evaluation.progress, incidents: win,
        devices: Object.entries(snap.devices).map(([serial, d]) => ({ serial, state: d.state, scenario: d.scenario, runningMs: d.runningMs, idleMs: d.idleMs, stalled: d.stalled, timeoutMs: d.timeoutMs, valid: isRunningValid(d) })),
        onMiss,
      };
      lastAt = t;
      writer(`checkpoint-${n}.json`, JSON.stringify(rec, null, 2));
      log(formatCheckpointLine({ n, wave, elapsedMs: t - t0, done: done.length, total, evaluation, devices: snap.devices, final, kept }));
      if (evaluation.verdict === 'MISS') {
        const diagnosis = diagnoseMiss({ devices: snap.devices, incidents: win, completed: completedInWin, weights });
        const acts = final ? 'báo cáo (wave đã kết thúc)' : onMiss === 'stop' ? 'DỪNG phát kịch bản mới, chờ kịch bản đang chạy tự kết thúc rồi exit 6' : 'chỉ cảnh báo (--on-miss=warn)';
        log(`CHECKPOINT-MISS wave=${wave} #${n} ${evaluation.reasons.join('; ')} | chậm nhất: ${diagnosis.slowestRunning ? `${diagnosis.slowestRunning.id}@${diagnosis.slowestRunning.serial} ${fmtDur(diagnosis.slowestRunning.runningMs)}` : 'không có kịch bản đang chạy'} | hành động: ${acts}`);
        if (!final && !miss) {
          miss ={ wave, checkpoint: n, at: rec.at, onMiss, reasons: evaluation.reasons, progress: evaluation.progress, diagnosis, notRun: null, rerunCommand: null };
          writer('checkpoint-miss.json', JSON.stringify(miss, null, 2));
          if (onMiss === 'stop') stopped = true;
        }
      }
      return { ...evaluation, n };
    },
    /** Sau khi wave dừng: ghi danh sách chưa chạy + lệnh chạy lại vào checkpoint-miss.json. */
    finalizeMiss({ notRun, rerunCommand, keptPass = null, resumeRuns = null }) {
      if (!miss) return;
      miss = { ...miss, notRun, rerunCommand, ...(keptPass != null ? { keptPass, resumeRuns } : {}) };
      writer('checkpoint-miss.json', JSON.stringify(miss, null, 2));
      const keepNote = keptPass != null ? ` (đã PASS ${keptPass} kịch bản được GIỮ; resume chỉ chạy ${resumeRuns} kịch bản: chưa chạy + lỗi, KHÔNG chạy lại từ đầu)` : '';
      errLog(`CHECKPOINT-MISS: wave dừng, ${notRun.length} kịch bản chưa chạy${keepNote}. Điều tra nguyên nhân (xem checkpoint-miss.json), sửa, rồi chạy tiếp:\n  ${rerunCommand}`);
    },
    start() { if (!timer) { timer = setTimer(() => api.check(), intervalMs); timer?.unref?.(); } },
    stop() { if (timer) { clearTimer(timer); timer = null; } },
    /** Cuối wave: nếu chưa có checkpoint nào trong lượt này (wave < 5 phút) thì in 1 dòng CHECKPOINT cuối. */
    final() { api.stop(); if (n === startN) api.check({ final: true }); },
  };
  return api;
}

/** Số checkpoint-<n>.json lớn nhất đang có trong thư mục wave (0 nếu chưa có): lượt resume bắt đầu đánh số từ đó, không ghi đè. */
export function nextCheckpointNumber(waveDir) {
  try { return Math.max(0, ...fs.readdirSync(waveDir).map((f) => /^checkpoint-(\d+)\.json$/.exec(f)).filter(Boolean).map((m) => Number(m[1]))); } catch { return 0; }
}

/** Đọc checkpoint gần nhất (số n lớn nhất) và checkpoint-miss.json trong thư mục wave. Trả {latest, miss} (null nếu chưa có). */
export function readLatestCheckpoint(waveDir) {
  let latest = null;
  let miss = null;
  try {
    const nums = fs.readdirSync(waveDir).map((f) => /^checkpoint-(\d+)\.json$/.exec(f)).filter(Boolean).map((m) => Number(m[1])).sort((x, y) => y - x);
    if (nums.length) latest = JSON.parse(fs.readFileSync(path.join(waveDir, `checkpoint-${nums[0]}.json`), 'utf8'));
  } catch { /* chưa có */ }
  try { miss = JSON.parse(fs.readFileSync(path.join(waveDir, 'checkpoint-miss.json'), 'utf8')); } catch { /* chưa có */ }
  return { latest, miss };
}

/** Các dòng hiển thị cho qa:status (mảng rỗng nếu chưa có checkpoint). */
export function formatCheckpointStatus({ latest, miss }) {
  const lines = [];
  if (latest) {
    const p = latest.progress;
    lines.push(`Checkpoint gần nhất: #${latest.n}${latest.final ? ' (cuối)' : ''} lúc ${latest.at} (+${fmtDur(latest.elapsedMs)}): ${latest.verdict}, xong ${latest.done}/${latest.total}, tiến độ ${Math.round(p.doneMs / 1000)}s/${Math.round(p.expectedMs / 1000)}s kỳ vọng`
      + `${latest.reasons?.length ? ` | ${latest.reasons.join('; ')}` : latest.validRunning ? ' | đang chạy hợp lệ' : ''}`);
  } else lines.push('Checkpoint: chưa có (chưa tới chu kỳ đầu hoặc wave không bật checkpoint).');
  if (miss) {
    lines.push(`CHECKPOINT MISS (#${miss.checkpoint}, ${miss.onMiss}): ${miss.reasons.join('; ')}`);
    if (miss.diagnosis?.slowestRunning) lines.push(`  chậm nhất: ${miss.diagnosis.slowestRunning.id}@${miss.diagnosis.slowestRunning.serial} ${fmtDur(miss.diagnosis.slowestRunning.runningMs)}`);
    if (miss.notRun) lines.push(`  chưa chạy ${miss.notRun.length} kịch bản${miss.keptPass != null ? ` (giữ ${miss.keptPass} PASS, resume chạy ${miss.resumeRuns})` : ''}. Chạy tiếp sau khi điều tra: ${miss.rerunCommand}`);
  }
  return lines;
}
