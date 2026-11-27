export type Pt = { x: number; y: number };

/** Dung sai quanh đường nét (dp, mỗi phía) — đủ rộng cho tay bé 4 tuổi. */
export const SWIPE_TOLERANCE_DP = 48;
/** Tiến độ (tỉ lệ chiều dài) từ đó nét được "hút" về đủ. */
export const COMPLETE_RATIO = 0.9;
/** Số dp tối đa được tính thêm cho mỗi sự kiện chạm (chống nhảy cóc). */
export const MAX_JUMP_DP = 90;
/** Cho phép lùi nhẹ khi chiếu (dp) để không mất vị trí vì rung tay. */
const BACK_SLACK_DP = 6;

export function polylineLength(pts: Pt[]): number {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return L;
}

/** Điểm tại độ dài cung `s` (kẹp trong [0, L]). */
export function pointAt(pts: Pt[], s: number): Pt {
  if (pts.length === 0) return { x: 0, y: 0 };
  let rest = Math.max(0, s);
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (rest <= len && len > 0) {
      const t = rest / len;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
    }
    rest -= len;
  }
  return pts[pts.length - 1];
}

/** Các điểm lấy mẫu đều (cách ~`step` dp) từ độ dài cung 0 tới L, kèm độ dài cung của từng điểm. */
export function samplePolyline(pts: Pt[], step: number): { p: Pt; s: number }[] {
  const L = polylineLength(pts);
  if (pts.length === 0) return [];
  const n = Math.max(1, Math.round(L / step));
  return Array.from({ length: n + 1 }, (_, i) => ({ s: (L * i) / n, p: pointAt(pts, (L * i) / n) }));
}

/**
 * Chiếu `p` lên đoạn nét, chỉ xét phần có độ dài cung trong [lo, hi]. Trả về độ dài cung gần nhất & khoảng cách,
 * hoặc undefined nếu không có đoạn nào trong cửa sổ.
 */
export function projectOnPolyline(pts: Pt[], p: Pt, lo = 0, hi = Infinity): { s: number; dist: number } | undefined {
  let best: { s: number; dist: number } | undefined;
  let cum = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len > 0 && cum + len >= lo && cum <= hi) {
      // t được giới hạn theo cửa sổ [lo, hi] để không chiếu sang phần nét khác (nét tự cắt như số 8).
      const tMin = Math.max(0, (lo - cum) / len);
      const tMax = Math.min(1, (hi - cum) / len);
      const t0 = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (len * len);
      const t = Math.min(tMax, Math.max(tMin, t0));
      const dist = Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
      if (!best || dist < best.dist) best = { s: cum + t * len, dist };
    }
    cum += len;
  }
  return best;
}

/**
 * Tiến độ mới (độ dài cung) khi ngón tay ở `p`. Chỉ tăng khi p nằm trong dung sai quanh đoạn nét ngay phía trước
 * (không quá `maxJump` dp) → đi đúng chiều, không nhảy cóc; lệch ra ngoài thì giữ nguyên (không phạt, không âm).
 */
export function advanceProgress(pts: Pt[], progress: number, p: Pt, tol = SWIPE_TOLERANCE_DP, maxJump = MAX_JUMP_DP): number {
  const hit = projectOnPolyline(pts, p, Math.max(0, progress - BACK_SLACK_DP), progress + maxJump);
  if (!hit || hit.dist > tol) return progress;
  return Math.max(progress, hit.s);
}

/**
 * Bắt đầu một lượt vuốt tại `p`: được tiếp tục nếu chạm gần chỗ đã dừng, hoặc gần đầu nét (làm lại từ đầu).
 * Trả về tiến độ xuất phát, hoặc undefined nếu chạm quá xa (lượt vuốt này không tính).
 */
export function startGesture(pts: Pt[], progress: number, p: Pt, tol = SWIPE_TOLERANCE_DP): number | undefined {
  if (pts.length === 0) return undefined;
  if (Math.hypot(p.x - pointAt(pts, progress).x, p.y - pointAt(pts, progress).y) <= tol) return progress;
  if (Math.hypot(p.x - pts[0].x, p.y - pts[0].y) <= tol) return 0;
  return undefined;
}

export function isStrokeComplete(pts: Pt[], progress: number, ratio = COMPLETE_RATIO): boolean {
  const L = polylineLength(pts);
  return L === 0 || progress >= L * ratio;
}
