// Cờ TEACHER_CALL_ASSETS cho build QA (spec 002, FR-019): release luôn dùng video full, từ chối stub.
/** @returns {{ mode: 'stub'|'full', error?: string }} */
export function resolveTeacherCallFlag(flavor, value) {
  const v = value === undefined || value === '' ? undefined : value;
  if (v !== undefined && v !== 'stub' && v !== 'full') return { mode: 'stub', error: `TEACHER_CALL_ASSETS="${v}" không hợp lệ (chỉ stub|full)` };
  if (flavor === 'release') {
    if (v === 'stub') return { mode: 'stub', error: 'build release từ chối TEACHER_CALL_ASSETS=stub (FR-019): bản phát hành phải chứa video full' };
    return { mode: 'full' };
  }
  return { mode: v === 'full' ? 'full' : 'stub' };
}
