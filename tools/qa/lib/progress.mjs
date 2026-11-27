// Giám sát wave (thuần/test được): ETA, ngân sách, tiến độ sống (progress.json), watchdog máy.
import fs from 'node:fs';
import path from 'node:path';
import { estimateDuration } from './schedule.mjs';

export const BUDGET_FACTOR = 1.5;
export const BUDGET_MIN_MINUTES = 20;
/** Sau khi hết ngân sách, chờ kịch bản đang chạy nốt tối đa chừng này rồi kill. */
export const BUDGET_GRACE_MS = 2 * 60_000;
/** Watchdog máy: không hoạt động > FACTOR x timeout hiệu lực của kịch bản đang chạy -> kill shard. */
export const SHARD_WATCHDOG_FACTOR = 2;
export const PROGRESS_FILE = 'progress.json';

/** Trọng số (ms) của kịch bản: số đo lịch sử hoặc ước lượng theo loại. */
export const weightOf = (s, durations) => {
  const d = durations?.get?.(s.id);
  return Number.isFinite(d) ? d : estimateDuration(s);
};

/** ETA wave: pha song song = tổng ước lượng / số máy; pha tuần tự (máy chuẩn) cộng thêm nguyên. */
export function estimateEtaMs(parallelItems, serialItems, durations, nDevices) {
  const sum = (l) => l.reduce((a, s) => a + weightOf(s, durations), 0);
  return Math.round(sum(parallelItems) / Math.max(1, nDevices) + sum(serialItems));
}

/**
 * Ngân sách wave: cờ --budget-min > env QA_WAVE_BUDGET_MIN > mặc định max(20 phút, 1,5 x ETA). 0 = không giới hạn.
 * Trả {ms|null, unlimited, source}.
 */
export function resolveBudget({ flag = null, env = process.env.QA_WAVE_BUDGET_MIN, etaMs }) {
  const pick = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v));
  const f = pick(flag);
  const e = f === null ? pick(env) : null;
  const v = f ?? e;
  if (v === 0) return { ms: null, unlimited: true, source: f !== null ? '--budget-min' : 'QA_WAVE_BUDGET_MIN' };
  if (v !== null) return { ms: v * 60_000, unlimited: false, source: f !== null ? '--budget-min' : 'QA_WAVE_BUDGET_MIN' };
  const min = Math.max(BUDGET_MIN_MINUTES, Math.ceil((BUDGET_FACTOR * etaMs) / 60_000));
  return { ms: min * 60_000, unlimited: false, source: `mặc định max(${BUDGET_MIN_MINUTES}p, ${BUDGET_FACTOR} x ETA)` };
}

/** Đồng hồ ngân sách: expired() -> không bắt đầu kịch bản mới; graceOver() -> kill kịch bản còn chạy. `now` tiêm được. */
export function createBudget({ ms, graceMs = BUDGET_GRACE_MS, now = Date.now } = {}) {
  const t0 = now();
  return {
    ms: ms ?? null,
    expired: () => ms != null && now() - t0 >= ms,
    graceOver: () => ms != null && now() - t0 >= ms + graceMs,
    leftMs: () => (ms == null ? null : Math.max(0, ms - (now() - t0))),
  };
}

/** Watchdog cấp wave: idleMs (không có log/ảnh mới, trừ host ngủ) > factor x timeout hiệu lực -> kill. */
export function shardWatchdog({ idleMs, timeoutMs, factor = SHARD_WATCHDOG_FACTOR }) {
  const limitMs = factor * timeoutMs;
  return { kill: idleMs > limitMs, idleMs, limitMs };
}

/** Khôi phục máy nghi hỏng: dọn driver (adb forward --remove-all + force-stop) rồi kiểm tra còn sống. 'recovered' | 'dead'. */
export function recoverDevice(serial, { clean, ensure }) {
  try { clean(serial); } catch { /* bỏ qua */ }
  let ok = false;
  try { ok = !!ensure(serial); } catch { ok = false; }
  return ok ? 'recovered' : 'dead';
}

export const fmtDur = (ms) => {
  if (ms == null || !Number.isFinite(ms)) return '?';
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = s % 60;
  return h ? `${h}h${String(m).padStart(2, '0')}m` : m ? `${m}m${String(r).padStart(2, '0')}s` : `${r}s`;
};

/**
 * Trạng thái sống của wave. Gọi start/finish/setDevice/touch; snapshot() trả đối tượng ghi vào progress.json.
 * weights: Map id -> ms (ước lượng) để tính ETA còn lại. stallMs: ngưỡng cờ `stalled` của từng máy.
 */
export function createProgress({ wave, dir = null, devices, ids, weights = new Map(), etaMs = 0, budget = null, stallMs = 180_000, now = Date.now, preDone = new Map(), run = 1, pid = process.pid }) {
  const t0 = now();
  const pending = new Set(ids.filter((id) => !preDone.has(id)));
  const done = new Map(preDone); // id -> status (kết quả PASS giữ từ lượt trước tính là xong; total/done phản ánh TOÀN WAVE)
  const dev = Object.fromEntries(devices.map((s) => [s, { state: 'idle', scenario: null, startedAt: null, lastActivityAt: null, done: 0, timeoutMs: null }]));
  let finished = false;
  let note = null;
  let notRun = [];
  const w = (id) => weights.get(id) ?? 90_000;
  const api = {
    start(serial, id, { timeoutMs = null } = {}) {
      pending.delete(id);
      Object.assign(dev[serial] ??= { done: 0 }, { state: 'running', scenario: id, startedAt: now(), lastActivityAt: now(), timeoutMs });
      api.flush();
    },
    finish(serial, id, status) {
      done.set(id, status);
      const d = dev[serial];
      if (d) Object.assign(d, { state: d.state === 'dead' ? 'dead' : 'idle', scenario: null, startedAt: null, done: d.done + 1 });
      api.flush();
    },
    /** Trả kịch bản về hàng đợi (máy mất/watchdog). */
    requeue(serial, id) {
      pending.add(id);
      const d = dev[serial];
      if (d) Object.assign(d, { scenario: null, startedAt: null });
      api.flush();
    },
    setDevice(serial, state) { if (dev[serial]) dev[serial].state = state; api.flush(); },
    touch(serial, at) { if (dev[serial]) dev[serial].lastActivityAt = at; },
    setNote(n) { note = n; },
    end({ notRunIds = [] } = {}) { finished = true; notRun = notRunIds; api.flush(); },
    snapshot() {
      const t = now();
      const running = Object.entries(dev).filter(([, d]) => d.scenario);
      const alive = Object.values(dev).filter((d) => d.state !== 'dead').length || 1;
      const work = [...pending].reduce((a, id) => a + w(id), 0)
        + running.reduce((a, [, d]) => a + Math.max(0, w(d.scenario) - (t - d.startedAt)), 0);
      const statuses = [...done.values()];
      const devices2 = Object.fromEntries(Object.entries(dev).map(([s, d]) => {
        const idleMs = d.scenario && d.lastActivityAt ? t - d.lastActivityAt : 0;
        return [s, { state: d.state, scenario: d.scenario, startedAt: d.startedAt ? new Date(d.startedAt).toISOString() : null, runningMs: d.startedAt ? t - d.startedAt : 0,
          lastActivityAt: d.lastActivityAt ? new Date(d.lastActivityAt).toISOString() : null, idleMs, stalled: !!d.scenario && idleMs > stallMs, timeoutMs: d.timeoutMs, done: d.done }];
      }));
      return {
        wave, pid, run, kept: preDone.size, updatedAt: new Date(t).toISOString(), startedAt: new Date(t0).toISOString(), elapsedMs: t - t0, finished,
        total: ids.length, done: done.size, pending: pending.size, running: running.length,
        failed: statuses.filter((s) => s === 'fail').length, infra: statuses.filter((s) => s === 'infra-error').length, review: statuses.filter((s) => s === 'review').length,
        noResult: statuses.filter((s) => s === 'no-result').length,
        etaMs, etaRemainingMs: Math.round(work / alive), budgetMs: budget?.ms ?? null, budgetLeftMs: budget?.leftMs?.() ?? null, budgetExpired: !!budget?.expired?.(),
        notRun, note, devices: devices2,
      };
    },
    flush() {
      if (!dir) return;
      try {
        fs.mkdirSync(dir, { recursive: true });
        const f = path.join(dir, PROGRESS_FILE);
        const tmp = `${f}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(api.snapshot(), null, 2));
        fs.renameSync(tmp, f);
      } catch { /* không ghi được: bỏ qua, không làm sập wave */ }
    },
  };
  return api;
}

/** Dòng tiến độ ngắn (in định kỳ). */
export function formatProgressLine(p) {
  const devs = Object.entries(p.devices).map(([s, d]) => `${s}: ${d.state === 'dead' ? 'MẤT' : d.scenario ? `${d.scenario} ${fmtDur(d.runningMs)}${d.stalled ? ' STALL?' : ''}` : d.state === 'suspect' ? 'nghi hỏng' : 'rảnh'}`);
  return `[tiến độ] ${p.done}/${p.total} xong (FAIL ${p.failed}, infra ${p.infra}, đang chạy ${p.running}, chờ ${p.pending}) | đã ${fmtDur(p.elapsedMs)} | ETA còn ${fmtDur(p.etaRemainingMs)}`
    + `${p.budgetMs != null ? ` | ngân sách còn ${fmtDur(p.budgetLeftMs)}` : ''} | ${devs.join('; ')}`;
}

/** Bảng trạng thái cho `npm run qa:status` (từ progress.json). `now` để test/phát hiện file cũ. */
export function formatStatusTable(p, now = Date.now()) {
  const age = now - Date.parse(p.updatedAt);
  const lines = [
    `Wave ${p.wave}${p.run > 1 ? ` (lượt ${p.run}, giữ ${p.kept} PASS từ lượt trước)` : ''}: ${p.finished ? 'ĐÃ KẾT THÚC' : 'đang chạy'}  |  ${p.done}/${p.total} xong  FAIL ${p.failed}  infra ${p.infra}  review ${p.review}  chờ ${p.pending}  đang chạy ${p.running}`,
    `Đã chạy ${fmtDur(p.elapsedMs)}  |  ETA còn ${fmtDur(p.etaRemainingMs)}  |  ngân sách ${p.budgetMs == null ? 'không giới hạn' : `còn ${fmtDur(p.budgetLeftMs)} / ${fmtDur(p.budgetMs)}${p.budgetExpired ? ' (HẾT)' : ''}`}`,
  ];
  if (!p.finished && age > 60_000) lines.push(`CẢNH BÁO: progress.json cũ ${fmtDur(age)} — tiến trình wave có thể đã chết/treo.`);
  if (p.note) lines.push(`Ghi chú: ${p.note}`);
  lines.push('', 'Máy                 Trạng thái  Kịch bản                         Chạy     Im lặng  Xong');
  for (const [s, d] of Object.entries(p.devices)) {
    lines.push(`${s.padEnd(19)} ${(d.state + (d.stalled ? '!' : '')).padEnd(11)} ${String(d.scenario ?? '-').padEnd(32)} ${(d.scenario ? fmtDur(d.runningMs) : '-').padEnd(8)} ${(d.scenario ? fmtDur(d.idleMs) : '-').padEnd(8)} ${d.done}`);
  }
  if (p.notRun?.length) lines.push('', `CHƯA CHẠY (${p.notRun.length}): ${p.notRun.join(', ')}`);
  return lines.join('\n');
}
