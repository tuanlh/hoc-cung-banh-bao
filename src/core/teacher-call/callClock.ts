/** Đồng hồ cuộc gọi mm:ss theo vị trí video (hàm thuần, T288). Âm/NaN → 00:00. */
export function formatCallClock(positionMs: number): string {
  const total = Number.isFinite(positionMs) && positionMs > 0 ? Math.floor(positionMs / 1000) : 0;
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
