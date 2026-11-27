import { Animated } from 'react-native';
import { qaRuntime } from '../../core/qa';

/**
 * Reanimated ReducedMotionConfig không tắt Animated của RN. Animation lặp vô hạn làm `maestro hierarchy`/uiautomator
 * không "idle". Vá toàn cục Animated.loop (anim=off: không chạy) và Animated.timing (off: duration 0; fast: /5).
 * Đọc qaRuntime tại thời điểm gọi nên đổi cấu hình giữa chừng vẫn đúng.
 */
export function installAnimPatch(): void {
  const A = Animated as unknown as Record<string, unknown> & { __qaPatched?: boolean };
  if (A.__qaPatched) return;
  try {
    const origLoop = A.loop as (...a: unknown[]) => unknown;
    const origTiming = A.timing as (v: unknown, c: Record<string, unknown>) => unknown;
    A.loop = (anim: unknown, cfg: unknown) =>
      qaRuntime.anim === 'off'
        ? { start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }), stop() {}, reset() {} }
        : origLoop(anim, cfg);
    A.timing = (v: unknown, cfg: Record<string, unknown>) => {
      if (qaRuntime.anim === 'real') return origTiming(v, cfg);
      const k = qaRuntime.anim === 'off' ? 0 : 0.2;
      return origTiming(v, { ...cfg, duration: Math.round(((cfg.duration as number) ?? 500) * k), delay: Math.round(((cfg.delay as number) ?? 0) * k) });
    };
    A.__qaPatched = true;
  } catch {
    // Animated không cho ghi đè: bỏ qua (chỉ ảnh hưởng độ ổn định ảnh chụp)
  }
}
