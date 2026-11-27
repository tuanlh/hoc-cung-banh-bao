// Fail-fast của parallel.mjs: sau lỗi đầu tiên (FAIL / infra-error / stall) không phát kịch bản mới (CLAUDE.md: DỪNG khi gặp lỗi,
// điều tra rồi `--resume`). Kịch bản đang chạy vẫn được chờ xong; phần chưa chạy nằm trong notRun để --resume làm nốt.

/** Wave có nhiều hơn ngưỡng này thì fail-fast BẬT mặc định. */
export const FAIL_FAST_DEFAULT_MIN = 4;

/** Trạng thái kết quả được coi là lỗi làm dừng phát kịch bản mới ('review' = cần xem, không phải lỗi). */
export const FAIL_FAST_STATUSES = new Set(['fail', 'infra-error', 'stall', 'timeout']);

/** flag: true (--fail-fast) | false (--no-fail-fast) | null/undefined (tự động theo số kịch bản của lượt này). */
export function resolveFailFast(flag, total, min = FAIL_FAST_DEFAULT_MIN) {
  if (flag === true || flag === false) return flag;
  return total > min;
}

export function createFailFast({ enabled }) {
  let trigger = null;
  return {
    enabled: !!enabled,
    /** Ghi một kết quả; trả true nếu lần này làm fail-fast kích hoạt (lần đầu). */
    record(status, info = {}) {
      if (!enabled || trigger || !FAIL_FAST_STATUSES.has(String(status))) return false;
      trigger = { status: String(status), at: new Date().toISOString(), ...info };
      return true;
    },
    get tripped() { return trigger !== null; },
    get trigger() { return trigger; },
  };
}
