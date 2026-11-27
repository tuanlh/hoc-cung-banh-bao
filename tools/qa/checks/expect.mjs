// Tri-state cho R2/R3/R5/R7 (đo theo mục tiêu): PASS (đo được > 0, đạt) | N/A (đo 0, kịch bản khai không có) | FAIL.
// Từng check chỉ gắn `status` + `info.measured` (0 => na, vẫn pass:true). Việc "khai có mà đo 0 => FAIL" làm ở cấp kịch bản
// (applyExpect) vì màn cuối của game thường là chúc mừng (0 mục tiêu) còn mục tiêu nằm ở snapshot mid-*.

/** Gắn status/measured cho kết quả check: fail nếu có vi phạm, na nếu measured==0, ngược lại pass. */
export function withTri(res, measured) {
  const status = !res.pass ? 'fail' : measured === 0 ? 'na' : 'pass';
  return { ...res, status, na: status === 'na', info: { ...res.info, measured } };
}

export const NO_TARGET_MSG = 'kịch bản khai cần mục tiêu nhưng đo được 0';

/**
 * Áp kỳ vọng cấp kịch bản. expectMap: {R2,R3,R5,R7: 'some'|'none'} (catalog.expectTargets); groups: các mảng check
 * (lượt cuối trước, rồi từng snapshot mid). Với mỗi R có kỳ vọng 'some' mà MỌI phép đo đều có measured==0 -> check của
 * nhóm đầu (hoặc nhóm đầu tiên có R đó) đổi sang FAIL. Sửa tại chỗ, trả về danh sách R bị chuyển FAIL.
 */
export function applyExpect(expectMap, groups) {
  const failed = [];
  if (!expectMap) return failed;
  for (const [r, want] of Object.entries(expectMap)) {
    if (want !== 'some') continue;
    const all = groups.flatMap((g) => (g || []).filter((c) => c.id === r && c.pass !== null && c.status));
    if (!all.length || all.some((c) => (c.info?.measured ?? 0) > 0)) continue;
    const target = all[0];
    target.pass = false;
    target.status = 'fail';
    target.na = false;
    target.violations = [...(target.violations || []), { reason: NO_TARGET_MSG, expect: 'some' }];
    failed.push(r);
  }
  return failed;
}
