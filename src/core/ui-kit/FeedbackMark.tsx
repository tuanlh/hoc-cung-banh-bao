import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { CheckIcon, CrossIcon, SparkleIcon } from './Icons';
import { theme } from './theme';

export const FEEDBACK_MS = 700;
export const FEEDBACK_SIZE = 120;

const BURST_ANGLES = [0, 60, 120, 180, 240, 300] as const;

export interface FeedbackMarkProps {
  kind: 'correct' | 'wrong';
  /** Tâm dấu theo toạ độ của View cha (dp). */
  x: number;
  y: number;
  onDone?: () => void;
}

/**
 * Dấu tích xanh (đúng) + pháo sao toả tròn / dấu X đỏ (sai) + lắc nhẹ vui nhộn:
 * nảy lên rồi mờ dần trong ~700ms. Không nhận chạm (pointerEvents none).
 */
export function FeedbackMark({ kind, x, y, onDone }: FeedbackMarkProps) {
  const scale = useRef(new Animated.Value(0.3)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    let cancelled = false;
    let anim: Animated.CompositeAnimation | undefined;
    const run = (reduce: boolean) => {
      if (cancelled) return;
      const fade = Animated.sequence([
        Animated.delay(reduce ? 400 : 450),
        Animated.timing(opacity, { toValue: 0, duration: reduce ? 300 : 250, useNativeDriver: true }),
      ]);
      const motion: Animated.CompositeAnimation[] = [fade];
      if (reduce) {
        scale.setValue(1);
        burst.setValue(0);
      } else {
        motion.push(
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.25, duration: 180, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
            Animated.timing(scale, { toValue: 1, duration: 120, useNativeDriver: true }),
          ]),
        );
        if (kind === 'correct') {
          motion.push(
            Animated.timing(burst, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          );
        } else {
          motion.push(
            Animated.sequence([
              Animated.timing(shake, { toValue: 10, duration: 60, useNativeDriver: true }),
              Animated.timing(shake, { toValue: -10, duration: 80, useNativeDriver: true }),
              Animated.timing(shake, { toValue: 6, duration: 65, useNativeDriver: true }),
              Animated.timing(shake, { toValue: -6, duration: 65, useNativeDriver: true }),
              Animated.timing(shake, { toValue: 0, duration: 55, useNativeDriver: true }),
            ]),
            Animated.sequence([
              Animated.timing(tilt, { toValue: 1, duration: 60, useNativeDriver: true }),
              Animated.timing(tilt, { toValue: -1, duration: 80, useNativeDriver: true }),
              Animated.timing(tilt, { toValue: 0.5, duration: 65, useNativeDriver: true }),
              Animated.timing(tilt, { toValue: -0.5, duration: 65, useNativeDriver: true }),
              Animated.timing(tilt, { toValue: 0, duration: 55, useNativeDriver: true }),
            ]),
          );
        }
      }
      anim = Animated.parallel(motion);
      anim.start(({ finished }) => {
        if (finished && !cancelled) done.current?.();
      });
    };
    let reduceRequest: Promise<boolean> | undefined;
    try {
      reduceRequest = AccessibilityInfo?.isReduceMotionEnabled?.();
    } catch {
      reduceRequest = undefined;
    }
    if (reduceRequest) reduceRequest.then(run, () => run(false));
    else run(false);
    return () => {
      cancelled = true;
      anim?.stop();
    };
  }, [burst, kind, opacity, scale, shake, tilt]);

  const rotate = tilt.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] });
  const burstOpacity = burst.interpolate({ inputRange: [0, 0.25, 0.85, 1], outputRange: [0, 1, 0.9, 0] });
  const burstScale = burst.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.4, 1.15, 0.65] });

  return (
    <Animated.View
      pointerEvents="none"
      testID={kind === 'correct' ? 'feedback-correct' : 'feedback-wrong'}
      style={[
        styles.mark,
        kind === 'correct' ? styles.correctBadge : styles.wrongBadge,
        {
          left: x - FEEDBACK_SIZE / 2,
          top: y - FEEDBACK_SIZE / 2,
          opacity,
          transform: [{ translateX: shake }, { rotate }, { scale }],
        },
      ]}
    >
      {kind === 'correct' && (
        <View pointerEvents="none" style={styles.burstLayer}>
          {BURST_ANGLES.map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const dist = idx % 2 === 0 ? 74 : 66;
            const tx = burst.interpolate({ inputRange: [0, 1], outputRange: [Math.cos(rad) * 28, Math.cos(rad) * dist] });
            const ty = burst.interpolate({ inputRange: [0, 1], outputRange: [Math.sin(rad) * 28, Math.sin(rad) * dist] });
            return (
              <Animated.View
                key={deg}
                style={{
                  position: 'absolute',
                  opacity: burstOpacity,
                  transform: [{ translateX: tx }, { translateY: ty }, { scale: burstScale }],
                }}
              >
                <SparkleIcon size={idx % 2 === 0 ? 22 : 16} color={idx % 2 === 0 ? theme.colors.gold : '#69DB7C'} />
              </Animated.View>
            );
          })}
        </View>
      )}
      {kind === 'correct' ? <CheckIcon size={FEEDBACK_SIZE * 0.78} /> : <CrossIcon size={FEEDBACK_SIZE * 0.78} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  mark: {
    position: 'absolute',
    width: FEEDBACK_SIZE,
    height: FEEDBACK_SIZE,
    borderRadius: FEEDBACK_SIZE / 2,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 12,
    shadowColor: '#5C3D1E',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  correctBadge: {
    backgroundColor: 'rgba(255, 253, 240, 0.96)',
    borderColor: '#8CE99A',
  },
  wrongBadge: {
    backgroundColor: 'rgba(255, 245, 245, 0.96)',
    borderColor: '#FFA8A8',
  },
  burstLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
