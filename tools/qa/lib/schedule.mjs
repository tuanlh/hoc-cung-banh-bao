// Lập lịch QA (thuần, test được): ước lượng thời lượng theo loại, thời lượng đo được (trung vị 3 lượt hợp lệ gần nhất), hàng đợi động LPT.

/** Ước lượng (ms) theo loại khi chưa có số đo. */
// slow = lesson-slow-* (bé chậm, think=3000ms mỗi lần chạm: 3 game x ~90s + chuyển + mở app ~ 300s => timeout 3x chạm trần 15 phút).
export const KIND_ESTIMATE_MS = { lesson: 113_000, alphabet: 190_000, review: 154_000, system: 72_000, other: 90_000, slow: 300_000 };
/** Cộng thêm cho review có kéo thả (hook drag-correct-all). */
export const DRAG_EXTRA_MS = 110_000;

/** Loại kịch bản từ id (và flow nếu có): slow | review | system | alphabet | lesson | other. */
export function scenarioKind(s) {
  const id = String(s?.id ?? s ?? '');
  const flow = String(s?.flow ?? '');
  if (/^lesson-slow-/.test(id) || /play-lesson-slow/.test(flow)) return 'slow';
  if (/^review-/.test(id) || /\/review\//.test(flow)) return 'review';
  if (/^system-/.test(id) || /\/system\//.test(flow)) return 'system';
  if (/alphabet/.test(id) && (/^lesson-/.test(id) || /\/lessons\//.test(flow))) return 'alphabet';
  if (/^lesson-/.test(id) || /\/lessons\//.test(flow)) return 'lesson';
  return 'other';
}

/** Có kéo thả không (hook drag-* hoặc flow *-drag). */
export function hasDrag(s) {
  return (s?.after ?? []).some((h) => /^drag/.test(h)) || /drag/.test(String(s?.flow ?? ''));
}

/** Ước lượng thời lượng một kịch bản (ms): theo loại; review có kéo thả +110s. */
export function estimateDuration(s) {
  const kind = scenarioKind(s);
  return KIND_ESTIMATE_MS[kind] + (kind === 'review' && hasDrag(s) ? DRAG_EXTRA_MS : 0);
}

/** Timeout động theo kịch bản: max(TIMEOUT_MIN_S, 3 x thời lượng trung vị lịch sử / ước lượng theo loại), trần cứng 15 phút. */
export const TIMEOUT_MIN_S = Number(process.env.QA_TIMEOUT_MIN_S) || 300;
export const TIMEOUT_FACTOR = 3;
export const TIMEOUT_HARD_MAX_MS = 15 * 60_000;

/**
 * Timeout hiệu lực (ms) của một kịch bản. overrideMs (--scenario-timeout / QA_SCENARIO_TIMEOUT_MIN) thắng tất cả.
 * Trả {ms, source: 'override'|'3x-median'|'3x-estimate', baseMs?}.
 */
export function effectiveTimeout(s, durations, { overrideMs = null } = {}) {
  if (overrideMs > 0) return { ms: overrideMs, source: 'override' };
  const measured = durations?.get?.(s.id);
  const has = Number.isFinite(measured);
  const baseMs = has ? measured : estimateDuration(s);
  return { ms: Math.min(TIMEOUT_HARD_MAX_MS, Math.max(TIMEOUT_MIN_S * 1000, TIMEOUT_FACTOR * baseMs)), source: has ? '3x-median' : '3x-estimate', baseMs };
}

export function median(xs) {
  if (!xs.length) return undefined;
  const a = [...xs].sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/** Lượt này có dùng làm số đo thời lượng được không (loại infra, flow lỗi, suspended, timeout, attempt>1). */
export function isValidDurationRecord(r) {
  const t = r?.timing?.totalMs;
  if (!Number.isFinite(t)) return false;
  if (r.status === 'infra-error' || r.infra || r.flowOk === false) return false;
  if (r.suspended || r.suspendedMs > 0 || r.timing?.suspendedMs > 0) return false;
  if (r.timedOut || r.failClass === 'timeout') return false;
  if (r.attempt > 1) return false;
  return true;
}

/**
 * records: [{id, ms, mtime, startedAt?}] đã lọc hợp lệ -> Map id -> trung vị của 3 lượt gần nhất (theo mtime).
 * Loại lượt > 3x trung vị của cùng loại (kind) trước. Bỏ trùng theo (id, startedAt).
 */
export function pickDurations(records, { kindOf = scenarioKind, window = 3, outlierFactor = 3 } = {}) {
  const seen = new Set();
  const uniq = records.filter((r) => { const k = `${r.id}|${r.startedAt ?? r.mtime}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const byKind = new Map();
  for (const r of uniq) { const k = kindOf({ id: r.id }); (byKind.get(k) ?? byKind.set(k, []).get(k)).push(r.ms); }
  const kindMed = new Map([...byKind].map(([k, v]) => [k, median(v)]));
  const byId = new Map();
  for (const r of uniq) {
    if (r.ms > outlierFactor * kindMed.get(kindOf({ id: r.id }))) continue;
    (byId.get(r.id) ?? byId.set(r.id, []).get(r.id)).push(r);
  }
  const out = new Map();
  for (const [id, rs] of byId) out.set(id, median(rs.sort((a, b) => b.mtime - a.mtime).slice(0, window).map((r) => r.ms)));
  return out;
}

/** Thứ tự LPT: ước lượng giảm dần (hoà -> id tăng dần). weight(s) -> ms. */
export function lptOrder(list, weight) {
  return [...list].sort((a, b) => (weight(b) - weight(a)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * Hàng đợi động: mỗi worker (đồng thời) rút phần tử kế tiếp cho tới khi hết. runItem(worker, item) -> Promise<{requeue?, dead?}>:
 * requeue=true đưa item lại đầu hàng đợi (máy khác có thể nhận), dead=true loại worker. Trả {assigned: {worker: [item]}, left: [item]}.
 * `left` chỉ khác rỗng khi mọi worker đã chết.
 */
export async function runDynamicQueue(items, workers, runItem, { shouldStop = () => false } = {}) {
  const queue = [...items];
  const assigned = Object.fromEntries(workers.map((w) => [w, []]));
  await Promise.all(workers.map(async (w) => {
    while (queue.length && !shouldStop(w)) {
      const item = queue.shift();
      assigned[w].push(item);
      const r = (await runItem(w, item)) || {};
      if (r.requeue) { assigned[w].pop(); queue.unshift(item); }
      if (r.dead) return;
    }
  }));
  return { assigned, left: queue };
}
