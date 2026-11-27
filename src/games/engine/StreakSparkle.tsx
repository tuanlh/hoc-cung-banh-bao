import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { StarIcon } from '../../core/ui-kit';

export const SPARKLE_MS = 650;

const BURST_ANGLES = [
  { dx: -44, dy: -46, size: 22 },
  { dx: 46, dy: -44, size: 22 },
  { dx: -54, dy: 28, size: 18 },
  { dx: 54, dy: 28, size: 18 },
  { dx: 0, dy: -66, size: 26 },
  { dx: 0, dy: 56, size: 20 },
] as const;

export interface StreakSparkleProps {
  x: number;
  y: number;
  streak: number;
  onDone?: () => void;
}

/**
 * Hiệu ứng sao nhỏ bung nhẹ khi bé chọn đúng (chỉ hình ảnh, không chữ/điểm).
 * Khi đúng liên tiếp (`streak >= 2`), thêm tia sao rực rỡ hơn.
 */
export function StreakSparkle({ x, y, streak, onDone }: StreakSparkleProps) {
  const progress = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    let cancelled = false;
    let anim: Animated.CompositeAnimation | undefined;

    const run = (reduce: boolean) => {
      if (cancelled) return;
      if (reduce) {
        doneRef.current?.();
        return;
      }
      anim = Animated.parallel([
        Animated.timing(progress, { toValue: 1, duration: SPARKLE_MS, useNativeDriver: true }),
        Animated.sequence([
          Animated.delay(SPARKLE_MS * 0.45),
          Animated.timing(opacity, { toValue: 0, duration: SPARKLE_MS * 0.55, useNativeDriver: true }),
        ]),
      ]);
      anim.start(({ finished }) => {
        if (finished && !cancelled) doneRef.current?.();
      });
    };

    let req: Promise<boolean> | undefined;
    try {
      req = AccessibilityInfo?.isReduceMotionEnabled?.();
    } catch {
      req = undefined;
    }
    if (req) req.then(run, () => run(false));
    else run(false);

    return () => {
      cancelled = true;
      anim?.stop();
    };
  }, [progress, opacity]);

  const count = streak >= 2 ? 6 : 4;
  const rays = BURST_ANGLES.slice(0, count);

  return (
    <>
      {rays.map((ray, i) => {
        const tx = progress.interpolate({ inputRange: [0, 1], outputRange: [0, ray.dx] });
        const ty = progress.interpolate({ inputRange: [0, 1], outputRange: [0, ray.dy] });
        const scale = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.3, 1.15, 0.7] });
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            testID={i === 0 ? 'streak-sparkle' : undefined}
            style={[
              styles.particle,
              {
                left: x - ray.size / 2,
                top: y - ray.size / 2,
                opacity,
                transform: [{ translateX: tx }, { translateY: ty }, { scale }],
              },
            ]}
          >
            <StarIcon size={ray.size} />
          </Animated.View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  particle: { position: 'absolute' },
});
