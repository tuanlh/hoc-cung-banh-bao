import type { SessionStateName } from '../session-timer';

/** Dự phòng thêm ngoài thời lượng video: lời mời + màn kết thúc (T239). */
export const ELIGIBILITY_MARGIN_MS = 60_000;

/**
 * Có mời cuộc gọi không: phiên `active|warning`, còn ≥ thời lượng video + 60 s và asset hợp lệ.
 * Hàm thuần (FR-007, không mời khi sắp hết giờ / đã khoá).
 */
export function eligibility(sessionState: SessionStateName, remainingMs: number, durationMs: number, assetOk: boolean): boolean {
  if (!assetOk) return false;
  // 'idle' = chưa bắt đầu phiên: remainingMs là toàn bộ hạn mức nên vẫn xét theo ngưỡng thời gian.
  if (sessionState !== 'idle' && sessionState !== 'active' && sessionState !== 'warning') return false;
  if (!Number.isFinite(remainingMs) || !Number.isFinite(durationMs)) return false;
  return remainingMs >= durationMs + ELIGIBILITY_MARGIN_MS;
}
