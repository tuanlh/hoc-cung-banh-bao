// Bộ chọn kịch bản CHƯA ĐO một check R (T132) — hàm thuần, không I/O. CLI: tools/qa/missing-checks.mjs (npm run qa:missing).
// "Có số đo" = trong lượt MỚI NHẤT của kịch bản có check id R với pass === true|false (pass null = không đo:
// no-hierarchy/no-screenshot/...). R4/R5 FAIL chỉ vì app-not-foreground (dump rơi vào launcher) KHÔNG phải số đo thật.

const NOT_FOREGROUND = 'app-not-foreground';

const isMeasured = (c) => !!c && (c.pass === true || c.pass === false) && !(c.violations ?? []).some((v) => v?.reason === NOT_FOREGROUND);

/** Trạng thái đo của check R trong 1 kết quả: {measured, source:'final'|'snapshot'|null, note}. */
export function measureOf(result, R) {
  if (!result) return { measured: false, source: null, note: 'no-result' };
  const fin = (result.checks ?? []).find((c) => c.id === R);
  if (isMeasured(fin)) return { measured: true, source: 'final', note: '' };
  for (const sn of result.snapshots ?? []) {
    const c = (sn.checks ?? []).find((x) => x.id === R);
    if (isMeasured(c)) return { measured: true, source: 'snapshot', note: '' };
  }
  const bad = [fin, ...(result.snapshots ?? []).map((sn) => (sn.checks ?? []).find((x) => x.id === R))].filter(Boolean);
  if (bad.some((c) => (c.violations ?? []).some((v) => v?.reason === NOT_FOREGROUND))) return { measured: false, source: null, note: NOT_FOREGROUND };
  const st = bad.map((c) => c.info?.status).find(Boolean);
  return { measured: false, source: null, note: st ? `not-measured (${st})` : fin ? 'not-measured' : 'no-check-in-result' };
}

/**
 * catalog: mảng kịch bản; results: kết quả MỚI NHẤT mỗi id (mergeWaveDirs().results); rs: ['R4','R5'].
 * isCurrent(result) -> boolean (tuỳ chọn): khi có, lượt không thuộc bản app hiện tại coi là chưa đo (note 'stale-build').
 * Trả {missing:[{id, rs:[R...], reasons:{R:note}}], total, byR:{R:{applicable, missing}}}.
 */
export function selectMissing(catalog, results, rs, isCurrent = null) {
  const byId = new Map((results ?? []).map((r) => [r.id, r]));
  const missing = [];
  const byR = Object.fromEntries(rs.map((R) => [R, { applicable: 0, missing: 0 }]));
  for (const s of catalog) {
    const bad = {};
    for (const R of rs) {
      if (!(s.rubric ?? []).includes(R)) continue;
      byR[R].applicable++;
      const r = byId.get(s.id);
      let m = measureOf(r, R);
      if (m.measured && isCurrent && !isCurrent(r)) m = { measured: false, source: null, note: 'stale-build' };
      if (!m.measured) {
        bad[R] = m.note;
        byR[R].missing++;
      }
    }
    if (Object.keys(bad).length) missing.push({ id: s.id, rs: Object.keys(bad), reasons: bad });
  }
  return { missing, total: missing.length, byR };
}

/** Phân tích argv của CLI: R-id (R\d+), --json, --build-current, --qa-out <dir>. Trả {rs, json, buildCurrent, qaOut, errors}. */
export function parseArgs(argv) {
  const out = { rs: [], json: false, buildCurrent: false, qaOut: undefined, errors: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (/^R\d+$/.test(a)) { if (!out.rs.includes(a)) out.rs.push(a); }
    else if (a === '--json') out.json = true;
    else if (a === '--build-current') out.buildCurrent = true;
    else if (a === '--qa-out') out.qaOut = argv[++i];
    else out.errors.push(`Đối số không hợp lệ: ${a}`);
  }
  if (!out.rs.length && !out.errors.length) out.errors.push('Thiếu id check (vd R4 R5)');
  return out;
}
