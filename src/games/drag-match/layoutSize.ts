import { theme } from '../../core/ui-kit';

/** Cỡ vật kéo thả: tối đa 150, co để 2 hàng + khoảng cách 24dp vừa chiều cao (min 96dp). */
export function fitDragSize(height: number, preferred = 150): number {
  if (height <= 0) return preferred;
  return Math.max(theme.touch.min, Math.min(preferred, Math.floor((height - theme.touch.gap) / 2)));
}
