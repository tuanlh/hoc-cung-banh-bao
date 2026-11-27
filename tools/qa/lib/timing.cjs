// Phần thuần (không đụng thiết bị) của hạ tầng QA: đo thời gian từng bước, lỗi timeout, phân loại lỗi hạ tầng, gộp kết quả.
// Dùng bởi env.mjs / snap.mjs / video.mjs / bot.mjs / report.mjs và test (qa-tools.test.ts).
'use strict';

/** Lỗi hết thời gian của một lệnh ngoài; message luôn kèm lệnh + thời hạn. */
class QaTimeoutError extends Error {
  constructor(cmd, args, ms) {
    super(`Hết thời gian ${ms}ms: ${[cmd, ...(args || [])].join(' ').slice(0, 300)}`);
    this.name = 'QaTimeoutError';
    this.timeoutMs = ms;
  }
}

/**
 * Đo thời gian: log dạng `[t=+12.3s] bước` (tính từ lúc tạo) và cộng dồn ms theo tên bước.
 * Các bước KHÔNG loại trừ nhau (vd midMs là tổng pha mid, gồm cả midMaestroMs/midMeasureMs).
 */
function createTiming(log = (m) => console.log(m), now = () => Date.now()) {
  const t0 = now();
  const steps = {};
  const stamp = () => `+${((now() - t0) / 1000).toFixed(1)}s`;
  const add = (name, ms) => { steps[name] = (steps[name] || 0) + ms; };
  return {
    startedAt: new Date(t0).toISOString(),
    log: (msg) => log(`[t=${stamp()}] ${msg}`),
    add,
    timeSync(name, fn) {
      const s = now();
      try { return fn(); } finally { add(name, now() - s); }
    },
    async time(name, fn) {
      const s = now();
      try { return await fn(); } finally { add(name, now() - s); }
    },
    finish() {
      return { startedAt: new Date(t0).toISOString(), totalMs: now() - t0, steps: { ...steps } };
    },
  };
}

/** Mẫu lỗi do thiết bị/driver (không phải lỗi game). */
const INFRA_PATTERNS = [
  /device not found/i,
  /device '[^']*' not found/i,
  /device offline/i,
  /no devices\/emulators found/i,
  /Device server died/i,
  /adb server (?:didn't|did not) ACK/i,
  /UNAVAILABLE: io exception/i,
  /Hết thời gian \d+ms: adb/,
  // Driver Maestro trên thiết bị chết / mất adb forward ngay lúc khởi động flow (không phải crash app)
  /DeviceServerDiedException/,
  /StatusRuntimeException:\s*UNAVAILABLE/i,
  /\bUNAVAILABLE\b/,
];

/** Flow lỗi có phải do hạ tầng? Log rỗng (maestro chưa kịp chạy) cũng tính là hạ tầng. */
function isInfraFailure(logText, flowOk) {
  if (flowOk) return false;
  const t = String(logText || '');
  if (!t.trim()) return true;
  return INFRA_PATTERNS.some((re) => re.test(t));
}

/** Maestro không nối được adb server (dadb listDadbs timeout -> AndroidDeviceConnection.byId): adb server treo, không phải lỗi game/flow. */
const ADB_CONNECT_RE = /Connection timed out: connect|AndroidDeviceConnection\$Companion\.byId|AdbServer\.listDadbs/;

/** `maestro hierarchy` không trả JSON (driver chết/host vừa thức): hạ tầng, không phải lỗi game. */
const HIERARCHY_JSON_RE = /Không tìm thấy JSON trong đầu ra maestro hierarchy/;
/** Sau khi host thức dậy, trong khoảng này mọi lỗi "app không ở foreground" được coi là hạ tầng. */
const RESUME_GRACE_MS = 120_000;

/**
 * Phân loại một lượt chạy (thuần). Đầu vào: {flowOk, timedOut, suspended, text, hierarchyError, resumedRecently, foreground, appId}.
 * Trả {kind: 'ok'|'infra'|'timeout'|'fail', reason}.
 *  - suspended (host ngủ trong lượt) -> infra (tự retry), kể cả khi timer đã bắn.
 *  - timedOut mà không suspend -> 'timeout' (thu bằng chứng, retry tối đa 1 lần).
 *  - lỗi hạ tầng theo mẫu / hierarchy không có JSON / trong 120s sau khi thức mà app không ở foreground (ảnh launcher) -> infra.
 */
function classifyAttempt({ flowOk, timedOut, stalled, suspended, text, hierarchyError, resumedRecently, foreground, appId }) {
  if (suspended && (!flowOk || timedOut || stalled)) return { kind: 'infra', reason: 'suspended' };
  if (stalled) return { kind: 'stall', reason: 'stall' }; // đứng im (không log/ảnh mới trong STALL_MS): thu bằng chứng, retry 1 lần
  if (timedOut) return { kind: 'timeout', reason: 'timeout' };
  if (!flowOk && ADB_CONNECT_RE.test(String(text || ''))) return { kind: 'infra', reason: 'maestro-adb-connect' };
  if (HIERARCHY_JSON_RE.test(String(hierarchyError || '')) || HIERARCHY_JSON_RE.test(String(text || ''))) return { kind: 'infra', reason: 'hierarchy-no-json' };
  if (flowOk) return { kind: 'ok', reason: '' };
  if (isInfraFailure(text, false)) return { kind: 'infra', reason: 'infra-pattern' };
  if (resumedRecently && foreground != null && appId && !String(foreground).includes(appId)) return { kind: 'infra', reason: 'launcher-after-resume' };
  return { kind: 'fail', reason: '' };
}

/**
 * Ngân sách retry của một wave: mỗi kịch bản tối đa `maxRuns` lần chạy, tổng số kịch bản được retry <= ratio * total (tối thiểu 1).
 * tryConsume(id) trả true nếu được retry kịch bản này (mỗi id chỉ trừ ngân sách 1 lần); false -> vượt, phải dừng retry và báo.
 */
function createRetryBudget({ total, ratio = 0.15, maxRuns = 2, limit } = {}) {
  const cap = limit != null ? limit : Math.max(3, Math.floor((total || 0) * ratio));
  const used = new Set();
  const suppressed = [];
  return {
    maxRuns,
    cap,
    tryConsume(id) {
      if (used.has(id)) return true;
      if (used.size >= cap) { if (!suppressed.includes(id)) suppressed.push(id); return false; }
      used.add(id);
      return true;
    },
    get used() { return [...used]; },
    get suppressed() { return [...suppressed]; },
  };
}

/** Nhãn trạng thái trong report: lần chạy lại này qua thì 'PASS (flaky, attempt N)' (chỉ tính các lượt trong cùng lần chạy). */
function statusLabel(r) {
  const base = String(r.status).toUpperCase();
  const own = (r.attempts || []).filter((a) => !a.priorRun);
  if (r.status === 'pass' && own.length > 1) return `PASS (flaky, attempt ${own.length})`;
  return base;
}

/** Kết quả hạ tầng trong thư mục results có được phép ghi đè kết quả cũ không (chỉ khi cũ cũng không phải pass/fail thật). */
function mayOverwrite(prevStatus, newStatus) {
  return newStatus !== 'infra-error' || !prevStatus || prevStatus === 'infra-error';
}

const fmtS = (ms) => (ms / 1000).toFixed(1);

/** Các dòng markdown: bảng thời gian từng kịch bản + tổng + top chậm. */
function timingSection(results, waveMs) {
  const timed = results.filter((r) => r.timing && Number.isFinite(r.timing.totalMs));
  const lines = ['', '## Thời gian', ''];
  if (!timed.length) return [...lines, '(chưa có số đo thời gian trong các kết quả này)'];
  const sum = timed.reduce((a, r) => a + r.timing.totalMs, 0);
  lines.push(`- Tổng các kịch bản có số đo: ${fmtS(sum)}s (${timed.length}/${results.length})${waveMs != null ? `  |  Tổng lượt chạy này: ${fmtS(waveMs)}s` : ''}`);
  const cols = ['pmClearMs', 'maestroMs', 'midMs', 'hierarchyMs', 'screencapMs', 'densityMs', 'logcatMs', 'checksMs', 'dragHookMs'];
  lines.push('', `| Kịch bản | Bắt đầu | Tổng (s) | ${cols.map((c) => c.replace(/Ms$/, '')).join(' | ')} |`, `|---|---|---|${cols.map(() => '---').join('|')}|`);
  for (const r of timed) {
    const st = r.timing.steps || {};
    lines.push(`| ${r.id} | ${r.timing.startedAt} | ${fmtS(r.timing.totalMs)} | ${cols.map((c) => (st[c] != null ? fmtS(st[c]) : '-')).join(' | ')} |`);
  }
  const top = [...timed].sort((a, b) => b.timing.totalMs - a.timing.totalMs).slice(0, 5);
  lines.push('', 'Top chậm: ' + top.map((r) => `${r.id} (${fmtS(r.timing.totalMs)}s)`).join(', '));
  return lines;
}

module.exports = {
  QaTimeoutError, createTiming, INFRA_PATTERNS, isInfraFailure, mayOverwrite, timingSection, fmtS,
  HIERARCHY_JSON_RE, ADB_CONNECT_RE, RESUME_GRACE_MS, classifyAttempt, createRetryBudget, statusLabel,
};
