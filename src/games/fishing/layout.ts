// Hình học thuần của bờ hồ câu cá: cần câu + phao ở bên trái (trên cầu gỗ của ảnh nền), cá bơi ở vùng nước bên phải.
import { NAV_CLEAR_TOP, theme } from '../../core/ui-kit';
import type { Point } from '../engine/scene';

/** Biên độ bơi ngang (dp) và chu kỳ: tốc độ đỉnh ~ 2π·range/period ≈ 20dp/s, rất chậm. */
export const SWIM = { range: 16, ampY: 7, periodMs: 5200 };

/** Toạ độ (theo tỉ lệ cạnh ảnh) của đầu cần và đuôi cán trong ảnh `fishing-rod`. */
export const ROD_TIP = { x: 0.93, y: 0.05 };
export const ROD_BUTT = { x: 0.057, y: 0.91 };

/** Cạnh con cá treo ở lưỡi câu so với cá đang bơi. */
export const HANG = 0.86;

export interface FishingLayout {
  hookSize: number;
  /** Chỗ treo phao mồi lúc chờ. */
  hook: Point;
  /** Đầu cần câu: dây câu bắt đầu từ đây. */
  tip: Point;
  rod: { left: number; top: number; size: number };
  bucket: Point & { size: number };
  fishSize: number;
  fish: Point[];
  dropRadius: number;
  /** Chỗ lưỡi câu khi con cá treo bên dưới nằm đúng tại `at`. */
  biteAt(at: Point): Point;
  /** Độ cao lưỡi câu khi đã nhấc cá khỏi mặt nước. */
  liftY: number;
  overBucket: Point;
  /** Quãng cá rơi từ trên miệng xô xuống trong xô. */
  dropDistance: number;
}

/** Đỉnh phao (chỗ buộc dây) khi tâm phao ở `hook`. */
export function lineEnd(hook: Point, hookSize: number): Point {
  'worklet';
  return { x: hook.x, y: hook.y - hookSize * 0.43 };
}

export function fishingLayout(width: number, height: number, n: number): FishingLayout {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const gap = theme.touch.gap;
  const hookSize = Math.max(theme.touch.min, Math.min(120, Math.round(h * 0.3)));
  const hook = { x: Math.round(w * 0.28), y: Math.max(NAV_CLEAR_TOP + hookSize / 2 + 12, Math.round(h * 0.52)) };
  const tip = { x: hook.x, y: Math.round(lineEnd(hook, hookSize).y - Math.max(36, h * 0.14)) };

  // Vùng cá bắt đầu cách phao nửa khoảng hở; cộng nửa khoảng hở trong ô nên cá không bao giờ sát phao dưới `gap`.
  const left = hook.x + hookSize / 2 + gap / 2;
  const slot = (w - left) / n;
  const fishSize = Math.max(theme.touch.min, Math.min(160, Math.floor(slot - gap - 2 * SWIM.range), Math.floor((h - NAV_CLEAR_TOP) * 0.62)));
  const midY = Math.round(NAV_CLEAR_TOP + (h - NAV_CLEAR_TOP) * 0.5);
  const sway = Math.max(0, Math.min(18, Math.floor((h - NAV_CLEAR_TOP - fishSize) / 2) - SWIM.ampY));
  const fish = Array.from({ length: n }, (_, i) => ({ x: left + slot * i + slot / 2, y: midY + (i % 2 ? sway : -sway) }));

  // Cán cần tựa trên cầu gỗ phía trái; đầu cần nằm ngay trên phao.
  const buttX = Math.round(w * 0.025);
  const size = Math.round((tip.x - buttX) / (ROD_TIP.x - ROD_BUTT.x));
  const rod = { left: Math.round(tip.x - ROD_TIP.x * size), top: Math.round(tip.y - ROD_TIP.y * size), size };

  const bucketSize = Math.round(Math.min(h * 0.34, w * 0.15));
  const bucket = { x: Math.round(w * 0.135), y: Math.round(h - bucketSize / 2 - 4), size: bucketSize };

  const hang = Math.round(fishSize * HANG);
  /** Từ tâm lưỡi câu xuống tâm con cá đang treo. */
  const reach = hookSize * 0.2 + hang / 2;
  const liftY = Math.round(Math.max(hookSize / 2 + 8, h * 0.26));
  const overBucket = { x: bucket.x, y: Math.round(Math.max(hookSize / 2, bucket.y - bucket.size / 2 - reach - hang * 0.3)) };

  return {
    hookSize,
    hook,
    tip,
    rod,
    bucket,
    fishSize,
    fish,
    dropRadius: Math.round(Math.max(72, slot * 0.56)),
    biteAt: (at) => ({ x: at.x, y: Math.round(at.y - reach) }),
    liftY,
    overBucket,
    dropDistance: Math.max(0, Math.round(bucket.y - (overBucket.y + reach))),
  };
}
