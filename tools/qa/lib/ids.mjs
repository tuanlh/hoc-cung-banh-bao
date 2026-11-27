// Kiểm testID có trong một đoạn mã nguồn (dùng bởi coverage.mjs; có test ở tests/unit/qa/coverage-ids.test.mjs).
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** id có xuất hiện trong `text`: literal, testID dựng động `prefix-${x}`, hoặc target-correct/target-wrong-N sinh bởi qaTargetIds(). */
export function idInText(text, id) {
  if (text.includes(id)) return true;
  if (/^target-(correct|wrong-\d+)$/.test(id) && text.includes('qaTargetIds')) return true;
  const parts = id.split('-');
  for (let k = parts.length - 1; k >= 1; k--) {
    const prefix = parts.slice(0, k).join('-');
    if (new RegExp(`${esc(prefix)}-(\\$\\{|['"\`]\\s*\\+)`).test(text)) return true;
  }
  return false;
}
