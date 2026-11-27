/**
 * Quỹ đạo 3 khối A-1-B của logo (hàm thuần). Toạ độ theo khung 1024×1024 của `assets/icon.png`.
 * Một vòng gồm 3 nhịp; mỗi nhịp nghỉ ở hình tháp rồi mỗi khối chạy (theo chiều kim đồng hồ) sang chỗ khối kế tiếp.
 * Khối chỉ tịnh tiến và co lại, không tự xoay, nên chữ luôn đứng thẳng.
 */
export const LOGO_FRAME = 1024;
export const BLOCK_W = 300;
export const BLOCK_H = 316;

/** Tâm 3 chỗ đứng, theo chiều kim đồng hồ: trên, dưới phải, dưới trái. Khối i bắt đầu ở SLOTS[i] (A, B, 1). */
export const SLOTS = [
  { x: 517.9, y: 335.1 },
  { x: 668.9, y: 645.3 },
  { x: 366.9, y: 645.3 },
] as const;

export const CYCLE_MS = 2400;
/** Phần đầu mỗi nhịp đứng yên. */
export const HOLD = 0.25;
/** Giữa nhịp: vòng quay nở ra và khối thu nhỏ để 3 khối không đè lên nhau. */
const SPREAD = 0.26;
const SHRINK = 0.26;

const CENTER = {
  x: (SLOTS[0].x + SLOTS[1].x + SLOTS[2].x) / 3,
  y: (SLOTS[0].y + SLOTS[1].y + SLOTS[2].y) / 3,
};
const POLAR = SLOTS.map((s) => ({ r: Math.hypot(s.x - CENTER.x, s.y - CENTER.y), a: Math.atan2(s.y - CENTER.y, s.x - CENTER.x) }));

const easeInOut = (v: number) => (1 - Math.cos(Math.PI * v)) / 2;

/** Vị trí tâm và tỉ lệ của khối `block` (0..2) tại `phase` (0..1 của một vòng). */
export function blockPose(block: number, phase: number): { x: number; y: number; scale: number } {
  const t = Math.min(Math.max(phase, 0), 1) * 3;
  const step = Math.min(Math.floor(t), 2);
  const e = easeInOut(Math.max(0, (t - step - HOLD) / (1 - HOLD)));
  const from = POLAR[(block + step) % 3]!;
  const to = POLAR[(block + step + 1) % 3]!;
  let turn = to.a - from.a;
  if (turn <= 0) turn += 2 * Math.PI;
  const bulge = Math.sin(Math.PI * e);
  const r = (from.r + (to.r - from.r) * e) * (1 + SPREAD * bulge);
  const a = from.a + turn * e;
  return { x: CENTER.x + r * Math.cos(a), y: CENTER.y + r * Math.sin(a), scale: 1 - SHRINK * bulge };
}

/** Bảng khung hình cho `Animated.interpolate` (native driver): độ lệch so với chỗ đứng ban đầu, theo đơn vị khung. */
export function blockKeyframes(block: number, samples = 120) {
  const inputRange = Array.from({ length: samples + 1 }, (_, i) => i / samples);
  const poses = inputRange.map((p) => blockPose(block, p));
  const home = SLOTS[block]!;
  return {
    inputRange,
    dx: poses.map((q) => q.x - home.x),
    dy: poses.map((q) => q.y - home.y),
    scale: poses.map((q) => q.scale),
  };
}
