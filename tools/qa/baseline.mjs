// Cập nhật baseline ảnh (R15) có chủ ý: copy ảnh actual -> tests/qa/baselines/<id>__<step>.png và ghi tests/qa/CHANGELOG.md kèm lý do.
// Dùng qua snap.mjs: npm run qa:baseline -- --scenario <id> --reason "<lý do>"
import fs from 'node:fs';
import path from 'node:path';
import { QA_DIR, catalogHash } from './lib/catalog.mjs';

export const CHANGELOG = path.join(QA_DIR, 'CHANGELOG.md');

/** Các step có baseline của kịch bản (cùng quy ước với R15 trong snap.mjs). */
export function baselineSteps(s) {
  if (s.baseline?.length) return s.baseline;
  return s.rubric?.includes('R15') ? ['final'] : [];
}

/** Kiểm tham số --update-baseline; trả mảng lỗi (rỗng = hợp lệ). */
export function validateBaselineArgs(a, known) {
  const errs = [];
  if (!a.byId || a.ids.length !== 1) errs.push('--update-baseline yêu cầu đúng một `--scenario <id>`.');
  else if (known && !known.some((s) => s.id === a.ids[0])) errs.push(`Không có kịch bản "${a.ids[0]}" trong catalog.`);
  if (!a.reason || !a.reason.trim()) errs.push('--update-baseline yêu cầu `--reason "<lý do>"` (ghi vào tests/qa/CHANGELOG.md).');
  return errs;
}

/** Ngày YYYY-MM-DD theo giờ máy. */
function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Nội dung mục CHANGELOG (thuần, dễ test). */
export function changelogEntry({ id, reason, hash, files, date = today() }) {
  return [
    '',
    `## ${date} — qa:baseline ${id}`,
    `- Lý do: ${reason.trim()}`,
    `- Catalog: ${hash}`,
    `- Cập nhật: ${files.length ? files.map((f) => `\`${f}\``).join(', ') : '(không có file nào)'}`,
    '',
  ].join('\n');
}

/**
 * Copy ảnh actual của các step baseline vào tests/qa/baselines và ghi CHANGELOG.
 * `findActual(name)` trả đường dẫn ảnh actual (hoặc undefined). Trả { updated:[tên], missing:[step] }.
 */
export function updateBaselines(s, reason, findActual) {
  const dest = path.join(QA_DIR, 'baselines');
  fs.mkdirSync(dest, { recursive: true });
  const updated = [];
  const missing = [];
  for (const step of baselineSteps(s)) {
    const name = `${s.id}__${step}.png`;
    const src = findActual(name);
    if (!src) {
      missing.push(step);
      continue;
    }
    fs.copyFileSync(src, path.join(dest, name));
    updated.push(name);
  }
  if (updated.length) {
    const text = fs.readFileSync(CHANGELOG, 'utf8').replace(/\s*$/, '\n');
    fs.writeFileSync(CHANGELOG, text + changelogEntry({ id: s.id, reason, hash: catalogHash(), files: updated.map((n) => `tests/qa/baselines/${n}`) }));
  }
  return { updated, missing };
}
