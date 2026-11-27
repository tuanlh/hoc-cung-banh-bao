// Phân tích gfxinfo (R13) và logcat FATAL/ANR (R14) — thuần.
'use strict';

/** Đầu ra `dumpsys gfxinfo <pkg>` -> {total, janky, jankyPct, p90, p95, p99}. */
function parseGfxinfo(text) {
  const num = (re) => {
    const m = re.exec(text);
    return m ? parseFloat(m[1]) : null;
  };
  const total = num(/Total frames rendered:\s*(\d+)/);
  const janky = num(/Janky frames:\s*(\d+)/);
  const jm = /Janky frames:\s*\d+\s*\(([\d.]+)%\)/.exec(text);
  return {
    total,
    janky,
    jankyPct: jm ? parseFloat(jm[1]) : total ? ((janky || 0) * 100) / total : null,
    p90: num(/90th percentile:\s*(\d+)ms/),
    p95: num(/95th percentile:\s*(\d+)ms/),
    p99: num(/99th percentile:\s*(\d+)ms/),
  };
}

/**
 * R13 (emulator): SO SÁNH TƯƠNG ĐỐI với baseline emulator (tools/qa/baseline-gfx.json), KHÔNG chặn.
 * WARN khi janky% hoặc p90 xấu đi > tolPct (mặc định 25%) so với baseline (và lệch tuyệt đối >= 1 điểm% / 1ms để khỏi nhiễu
 * khi baseline gần 0). Không có baseline -> pass=null, info.status='no-baseline'. Ngưỡng tuyệt đối (janky<5%, p90<20ms)
 * chỉ kiểm trên Galaxy A22 thật (hậu kiểm H6) — xem absoluteR13().
 */
function checkR13(g, baseline, tolPct = 25) {
  if (g.total === null) return { id: 'R13', pass: null, violations: [], warn: [{ reason: 'không đọc được gfxinfo' }], info: { ...g, status: 'no-gfxinfo' } };
  if (!baseline) return { id: 'R13', pass: null, violations: [], info: { ...g, status: 'no-baseline' } };
  const warn = [];
  if (g.total < 30) warn.push({ reason: `quá ít khung hình (${g.total}) để kết luận` });
  const worse = (cur, base, minDelta) => cur !== null && base !== null && base !== undefined && cur - base >= minDelta && cur > base * (1 + tolPct / 100);
  if (worse(g.jankyPct, baseline.jankyPct, 1)) warn.push({ reason: `janky ${g.jankyPct}% xấu hơn baseline ${baseline.jankyPct}% (>${tolPct}%)` });
  if (worse(g.p90, baseline.p90, 1)) warn.push({ reason: `p90 ${g.p90}ms xấu hơn baseline ${baseline.p90}ms (>${tolPct}%)` });
  return { id: 'R13', pass: true, violations: [], warn, info: { ...g, baseline, status: warn.length ? 'warn' : 'ok' } };
}

/** Ngưỡng tuyệt đối R13 (janky < 5% và p90 < 20ms): dùng cho hậu kiểm thiết bị thật Galaxy A22 (H6), không dùng ở emulator. */
function absoluteR13(g) {
  const v = [];
  if (g.total === null) v.push({ reason: 'không đọc được gfxinfo' });
  else {
    if (g.total < 30) v.push({ reason: `quá ít khung hình (${g.total}) để kết luận` });
    if (g.jankyPct !== null && g.jankyPct >= 5) v.push({ reason: `janky ${g.jankyPct}% (>=5)` });
    if (g.p90 !== null && g.p90 >= 20) v.push({ reason: `p90 ${g.p90}ms (>=20)` });
  }
  return { id: 'R13', pass: v.length === 0, violations: v, info: g };
}

/** logcat -> [{kind:'FATAL'|'ANR', line}] liên quan tới pkg. */
function findCrashes(logcat, pkg) {
  const out = [];
  const lines = logcat.split(/\r?\n/);
  const anr = new RegExp(`ANR in ${pkg.replace(/\./g, '\\.')}`);
  lines.forEach((l, i) => {
    if (/FATAL EXCEPTION/.test(l) && lines.slice(i, i + 4).join('\n').includes(pkg)) out.push({ kind: 'FATAL', line: l.trim() });
    else if (anr.test(l)) out.push({ kind: 'ANR', line: l.trim() });
  });
  return out;
}

module.exports = { parseGfxinfo, checkR13, absoluteR13, findCrashes };
