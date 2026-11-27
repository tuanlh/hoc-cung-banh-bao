// Ghi .qa-out/<wave>/report.md + summary.json. Dùng: node tools/qa/report.mjs <waveDir>
// Báo cáo luôn tính trên MỌI results/*.json có trong thư mục wave (kết quả các lần chạy trước được giữ, gộp theo id);
// kết quả của lần chạy hiện tại (nếu có) được ghi đè theo id. Trạng thái: pass | review | fail | infra-error (lỗi thiết bị, không phải lỗi game).
import fs from 'node:fs';
import path from 'node:path';
import { catalogHash } from './lib/catalog.mjs';
import timingLib from './lib/timing.cjs';

const { timingSection, mayOverwrite, statusLabel } = timingLib;

const icon = (p, c) => (c?.status === 'na' ? 'N/A' : p === true ? (c?.warn?.length ? 'WARN' : 'PASS') : p === false ? 'FAIL' : c?.info?.status === 'pending-W3' ? 'PENDING-W3' : '-');

/** Đọc mọi results/*.json đang có trong thư mục wave (kết quả các lần chạy trước được giữ). */
export function loadResults(waveDir) {
  const rd = path.join(waveDir, 'results');
  if (!fs.existsSync(rd)) return [];
  const out = [];
  for (const f of fs.readdirSync(rd).filter((x) => x.endsWith('.json') && !/\.attempt-\d+\.json$/.test(x)).sort()) {
    try { out.push(JSON.parse(fs.readFileSync(path.join(rd, f), 'utf8'))); } catch { /* file hỏng: bỏ qua */ }
  }
  return out;
}

/**
 * Gộp kết quả trên đĩa với kết quả lần chạy này (theo id). Kết quả infra-error KHÔNG đè kết quả thật cũ: tách ra `infraOnly`.
 * Trả {merged, infraOnly}.
 */
export function mergeResults(onDisk, current) {
  const byId = new Map(onDisk.map((r) => [r.id, r]));
  const infraOnly = [];
  for (const r of current) {
    const prev = byId.get(r.id);
    if (mayOverwrite(prev?.status, r.status)) byId.set(r.id, r);
    else infraOnly.push(r);
  }
  return { merged: [...byId.values()], infraOnly };
}

export function writeReport(waveDir, current, meta = {}) {
  const { merged: results, infraOnly } = mergeResults(loadResults(waveDir), current);
  const hash = catalogHash();
  const fail = results.filter((r) => r.status === 'fail');
  const infra = [...results.filter((r) => r.status === 'infra-error'), ...infraOnly];
  const review = results.filter((r) => r.status === 'review');
  const thisRun = new Set(current.map((r) => r.id));
  const allChecks = results.flatMap((r) => [...(r.checks || []), ...(r.snapshots || []).flatMap((sn) => sn.checks || [])]);
  const naCount = allChecks.filter((c) => c.status === 'na').length;
  const lines = [
    `# Báo cáo QA — ${meta.wave ?? path.basename(waveDir)}`,
    '',
    `- Catalog: \`tests/qa/scenarios.yaml\` @ ${hash}`,
    `- Thời gian: ${new Date().toISOString()}`,
    `- Thiết bị: ${meta.device ?? '?'}  |  Kịch bản trong thư mục: ${results.length} (chạy lần này: ${thisRun.size})  |  FAIL: ${fail.length}  |  Lỗi hạ tầng (infra-error): ${infra.length}  |  Cần xem lại (R15): ${review.length}  |  N/A (đo 0 mục tiêu, kịch bản khai không có): ${naCount}`,
  ];
  if (meta.aborted) {
    lines.push('', `> **WAVE BỊ DỪNG**: ${meta.aborted.reason}`, `> Chưa chạy (KHÔNG ghi kết quả, results cũ giữ nguyên): ${meta.aborted.notRun?.length ?? 0} kịch bản${meta.aborted.notRun?.length ? ` — ${meta.aborted.notRun.join(', ')}` : ''}`);
    if (meta.aborted.interrupted) lines.push(`> Bị gián đoạn giữa chừng (kết quả bị bỏ): ${meta.aborted.interrupted}`);
  }
  const nr = meta.budgetNotRun;
  const nrSet = new Set(nr?.notRun ?? []);
  if (nr) {
    lines.push('', `> **WAVE KHÔNG HOÀN TẤT — ${nr.reason}**`,
      `> CHƯA CHẠY (hết ngân sách/bị dừng), KHÔNG phải PASS: ${nr.notRun.length} kịch bản${nr.notRun.length ? ` — ${nr.notRun.join(', ')}` : ''}`);
    if (nr.interrupted?.length) lines.push(`> Bị kill giữa chừng (không có kết quả lần này): ${nr.interrupted.join(', ')}`);
  }
  lines.push(
    '',
    '| Kịch bản | Máy | Trạng thái | Flow | Lần chạy | Vi phạm / ghi chú |',
    '|---|---|---|---|---|---|',
  );
  for (const r of results) {
    const notes = [];
    if (r.status === 'infra-error') notes.push(`LỖI HẠ TẦNG (không phải lỗi game): ${(r.flowError || '').split('\n').slice(-2).join(' ').slice(0, 160)}`);
    else if (!r.flowOk) notes.push(`flow lỗi: ${(r.flowError || '').split('\n').slice(-2).join(' ').slice(0, 160)}`);
    for (const c of r.checks || []) {
      if (c.pass === false) notes.push(`${c.id}: ${JSON.stringify(c.violations).slice(0, 200)}`);
      else if (c.id === 'R15' && c.pass === null) notes.push('R15: chưa có baseline');
      if (c.warn?.length) notes.push(`${c.id} WARN: ${JSON.stringify(c.warn).slice(0, 200)}`);
      if (c.info?.status === 'pending-W3') notes.push(`${c.id}: chờ W3 (chưa mount TransitionScreen)`);
    }
    for (const sn of r.snapshots || []) {
      for (const c of sn.checks || []) if (c.pass === false) notes.push(`[${sn.step}] ${c.id}: ${JSON.stringify(c.violations).slice(0, 200)}`);
    }
    const own = (r.attempts || []).filter((x) => !x.priorRun);
    if (own.length > 1) notes.push('lượt: ' + own.map((x) => `#${x.attempt} ${String(x.status).toUpperCase()}${x.infraReason ? `(${x.infraReason})` : x.failClass === 'timeout' ? '(timeout)' : x.failClass === 'stall' ? '(stall)' : ''}`).join(' -> '));
    if (r.failClass === 'stall') notes.push('STALL: maestro đứng im (không log/ảnh mới), đã kill + thu bằng chứng');
    if (r.timeoutMs && r.status !== 'pass') notes.push(`timeout hiệu lực ${Math.round(r.timeoutMs / 1000)}s (${r.timeoutSource ?? '?'})`);
    else if (r.retried) notes.push('đã chạy lại 1 lần do lỗi hạ tầng');
    if ((r.attempts || []).some((x) => x.priorRun)) notes.push('có lượt cũ (chạy lại trong cùng wave): ' + r.attempts.filter((x) => x.priorRun).map((x) => `#${x.attempt} ${String(x.status).toUpperCase()}`).join(', '));
    if (r.suspended) notes.push(`host NGỦ ${Math.round((r.suspendedMs || 0) / 1000)}s trong lượt này`);
    if (r.retrySuppressed) notes.push('KHÔNG retry (vượt ngân sách retry)');
    if (r.timedOut && r.killVerified === false) notes.push('kill chưa xác nhận sạch (killVerified=false)');
    if (r.evidenceDir) notes.push(`bằng chứng: ${r.evidenceDir}`);
    if (meta.resume?.staleById?.[r.id]) notes.push(`PASS ở bản app cũ (fingerprint ${meta.resume.staleById[r.id]}; bản hiện tại ${meta.resume.fingerprint?.id ?? '?'}) — chạy lại bằng --rerun ${r.id}`);
    if (meta.resume && r.runIndex) notes.push(`chạy ở lượt ${r.runIndex}`);
    const stLabel = nrSet.has(r.id) ? `CHƯA CHẠY lần này (kết quả cũ: ${statusLabel(r)})` : statusLabel(r);
    lines.push(`| ${r.id} | ${r.device ?? meta.device ?? '-'} | ${stLabel} | ${r.flowOk ? 'ok' : 'LỖI'} | ${thisRun.has(r.id) ? 'lần này' : r.timing?.startedAt ?? 'cũ'} | ${notes.join('<br>') || ''} |`);
  }
  if (infraOnly.length) {
    lines.push('', '## Lỗi hạ tầng lần này (KHÔNG đè kết quả thật cũ trong results/)', '');
    for (const r of infraOnly) lines.push(`- ${r.id}: ${(r.flowError || '').split('\n').slice(-2).join(' ').slice(0, 200)}`);
  }
  const flaky = results.filter((r) => statusLabel(r).includes('flaky'));
  const susp = results.filter((r) => r.suspended);
  if (flaky.length || susp.length || meta.retry?.suppressed?.length) {
    lines.push('', '## Độ tin cậy lần chạy', '');
    if (flaky.length) lines.push(`- PASS nhờ chạy lại (flaky): ${flaky.map((r) => r.id).join(', ')}`);
    if (susp.length) lines.push(`- Host ngủ (suspend) trong lượt: ${susp.map((r) => `${r.id} (${Math.round((r.suspendedMs || 0) / 1000)}s)`).join(', ')} — thời lượng các lượt này KHÔNG dùng để chia việc`);
    if (meta.retry?.suppressed?.length) lines.push(`- Vượt ngân sách retry (${meta.retry.cap}): không retry ${meta.retry.suppressed.join(', ')}`);
  }
  if (meta.resume?.runs?.length) {
    const rs = meta.resume;
    const stale = Object.entries(rs.staleById ?? {});
    lines.push('', '## Các lượt chạy (resume)', '',
      `- Bản app (fingerprint): ${rs.fingerprint?.id ?? 'không xác định'}${rs.fingerprint?.source ? ` (${rs.fingerprint.source})` : ''}  |  catalog ${rs.fingerprint?.catalog ?? hash}`);
    for (const x of rs.runs) {
      lines.push(`- Lượt ${x.n} (${x.startedAt ?? '?'}, ${x.wallMs != null ? `${Math.round(x.wallMs / 1000)}s` : 'chưa kết thúc/không đo được'}, app ${x.fingerprintId ?? '?'}${x.keptCount ? `, giữ ${x.keptCount} PASS` : ''}): đã chạy ${x.ranIds.length}${x.ranIds.length ? ` — ${x.ranIds.join(', ')}` : ''}`);
    }
    lines.push(`- Thời gian tường cộng dồn các lượt: ${Math.round((rs.wallMsTotal ?? 0) / 1000)}s`);
    if (stale.length) lines.push(`- **PASS ở bản app cũ** (${stale.length}): ${stale.map(([id, fp]) => `${id} (fingerprint ${fp})`).join(', ')} — giữ nguyên theo mặc định; chạy lại có chủ ý bằng --rerun <id...> hoặc --rerun-pass-older-than-build`);
  }
  lines.push('', '## Chi tiết tiêu chí', '');
  for (const r of results) {
    lines.push(`- **${r.id}**: ${(r.checks || []).map((c) => `${c.id}=${icon(c.pass, c)}`).join(' ')}`);
    for (const sn of r.snapshots || []) {
      lines.push(`  - ${sn.step}: ${(sn.checks || []).map((c) => `${c.id}=${icon(c.pass, c)}`).join(' ') || '-'}${sn.hierarchyError ? ' (không lấy được hierarchy)' : ''}`);
    }
  }
  lines.push(...timingSection(results, meta.waveMs));
  if (meta.sources?.length) {
    const cum = results.reduce((a, r) => a + (r.timing?.totalMs || 0), 0);
    lines.push('', '## Gộp nhiều máy', '', `- Nguồn: ${meta.sources.map((x) => `${x.dir} (${x.device ?? '?'}, ${x.count} kịch bản)`).join('; ')}`,
      `- Thời gian tường (wall): ${((meta.waveMs || 0) / 1000).toFixed(0)}s  |  Tổng tích luỹ các kịch bản: ${(cum / 1000).toFixed(0)}s${meta.waveMs ? `  |  Tăng tốc ≈ ${(cum / meta.waveMs).toFixed(2)}x` : ''}`);
  }
  if (meta.sheets?.length) lines.push('', '## Contact sheets (agent chấm R16)', '', ...meta.sheets.map((s) => `- ${path.relative(waveDir, s)}`));
  fs.mkdirSync(waveDir, { recursive: true });
  fs.writeFileSync(path.join(waveDir, 'report.md'), lines.join('\n') + '\n');
  fs.writeFileSync(path.join(waveDir, 'summary.json'), JSON.stringify({ catalog: hash, meta: { ...meta, thisRun: [...thisRun] }, results, infraOnly }, null, 2));
  return { fail: fail.length, review: review.length, na: naCount, infra: infra.length, total: results.length, notRun: nr?.notRun?.length ?? 0 };
}

/**
 * Gộp nhiều thư mục wave (mỗi máy một thư mục) thành danh sách kết quả duy nhất theo id (kết quả thật đè infra-error).
 * Mỗi kết quả giữ `device` (từ r.device, hoặc summary.json meta.device của thư mục nguồn). Trả {results, sources, waveMs, devices}.
 * waveMs = thời gian tường: từ lúc bắt đầu sớm nhất tới lúc kết thúc muộn nhất (timing.startedAt+totalMs); thiếu số đo -> max meta.waveMs.
 */
export function mergeWaveDirs(dirs, { base = null } = {}) {
  let merged = [];
  const sources = [];
  let t0 = Infinity;
  let t1 = -Infinity;
  let maxWave = 0;
  const absorb = (rs) => {
    for (const r of rs) {
      const st = Date.parse(r.timing?.startedAt);
      if (Number.isFinite(st) && Number.isFinite(r.timing?.totalMs)) { t0 = Math.min(t0, st); t1 = Math.max(t1, st + r.timing.totalMs); }
    }
    // Trùng id giữa các thư mục (vd. chạy lại ở máy khác khi resume): lấy lượt chạy SAU (timing.startedAt); thiếu số đo -> thư mục sau đè như cũ.
    const byId = new Map(merged.map((x) => [x.id, x]));
    const keep = rs.filter((r) => {
      const p = byId.get(r.id);
      if (!p || p.status === 'infra-error' || r.status === 'infra-error') return true;
      const pt = Date.parse(p.timing?.startedAt);
      const rt = Date.parse(r.timing?.startedAt);
      return !(Number.isFinite(pt) && Number.isFinite(rt) && pt > rt);
    });
    merged = mergeResults(merged, keep).merged;
  };
  // base: thư mục wave gộp từ lượt trước (kết quả đã giữ); không tính vào sources/devices.
  if (base) absorb(loadResults(base));
  for (const dir of dirs) {
    let device;
    let w = 0;
    try {
      const sm = JSON.parse(fs.readFileSync(path.join(dir, 'summary.json'), 'utf8'));
      device = sm.meta?.device;
      w = sm.meta?.waveMs || 0;
    } catch { /* chưa có summary */ }
    const rs = loadResults(dir).map((r) => ({ ...r, device: r.device ?? device }));
    maxWave = Math.max(maxWave, w);
    absorb(rs);
    sources.push({ dir: path.basename(dir), device, count: rs.length });
  }
  const waveMs = Number.isFinite(t0) && t1 > t0 ? t1 - t0 : maxWave;
  return { results: merged, sources, waveMs, devices: [...new Set(sources.map((x) => x.device).filter(Boolean))] };
}

/** Ghi report.md + summary.json gộp vào outDir (kèm results/<id>.json để chạy lại report). */
export function writeMergedReport(dirs, outDir, meta = {}) {
  const m = mergeWaveDirs(dirs, { base: meta.useBase ? outDir : null });
  fs.mkdirSync(path.join(outDir, 'results'), { recursive: true });
  for (const r of m.results) fs.writeFileSync(path.join(outDir, 'results', `${r.id}.json`), JSON.stringify(r, null, 2));
  const { useBase, ...rest } = meta;
  // meta.waveMs (nếu có) = thời gian tường CỘNG DỒN các lượt resume; mặc định: từ lượt bắt đầu sớm nhất tới kết thúc muộn nhất.
  return writeReport(outDir, [], { ...rest, device: m.devices.join(', ') || '?', waveMs: meta.waveMs ?? m.waveMs, sources: m.sources });
}

if (process.argv[1] && process.argv[1].endsWith('report.mjs')) {
  const args = process.argv.slice(2);
  const oi = args.indexOf('--out');
  const out = oi >= 0 ? path.resolve(args[oi + 1]) : null;
  const dirs = args.filter((x, i) => !x.startsWith('--') && i !== oi + 1).map((x) => path.resolve(x));
  if (dirs.length > 1 || out) {
    if (!out) { console.error('Nhiều thư mục wave: cần --out <dir>'); process.exit(2); }
    console.log(writeMergedReport(dirs, out));
  } else {
    console.log(writeReport(path.resolve(dirs[0] || '.qa-out/last'), []));
  }
}
