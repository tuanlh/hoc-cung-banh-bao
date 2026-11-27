import React, { useEffect, useMemo } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import type { ViewHandle } from '../../../core/guidance';
import { sceneAnimated, useSceneCalm } from './calm';
import { poseAt, type Motion } from './motion';

/** Thời gian vật đích giảm tốc đến khi đứng hẳn lúc có gợi ý. */
export const CALM_MS = 700;
const STILL: Motion = { kind: 'still' };

export interface ActorProps {
  /** Tâm vật (toạ độ trong sân chơi). */
  x: number;
  y: number;
  width: number;
  height: number;
  motion?: Motion;
  /** Vật là đáp án của lượt: chậm lại rồi dừng khi hệ gợi ý đang chỉ vào. */
  isTarget?: boolean;
  /** Phần thân lật theo hướng bơi (chữ/hình học đặt trong `children` thì không bị lật). */
  body?: React.ReactNode;
  children?: React.ReactNode;
  viewRef?: React.RefObject<ViewHandle | null>;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Một vật trong sân chơi: vị trí gốc + chuyển động chạy trên UI thread. */
export function Actor({ x, y, width, height, motion = STILL, isTarget, body, children, viewRef, style, testID }: ActorProps) {
  const calm = useSceneCalm() && !!isTarget;
  const animated = sceneAnimated() && motion.kind !== 'still';
  const t = useSharedValue(0);
  const rate = useSharedValue(1);
  const stop = useSharedValue(false);
  useEffect(() => {
    stop.value = calm;
  }, [calm, stop]);
  useFrameCallback((f) => {
    'worklet';
    const dt = Math.min(f.timeSincePreviousFrame ?? 16, 48);
    const goal = stop.value ? 0 : 1;
    const step = dt / CALM_MS;
    rate.value = rate.value < goal ? Math.min(goal, rate.value + step) : Math.max(goal, rate.value - step);
    t.value += dt * rate.value;
  }, animated);
  const m = animated ? motion : STILL;
  const pose = useDerivedValue(() => poseAt(m, t.value), [m]);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: pose.value.x }, { translateY: pose.value.y }, { rotate: `${pose.value.rot}deg` }],
  }));
  const flip = useAnimatedStyle(() => ({ transform: [{ scaleX: pose.value.flip }] }));
  const frame = useMemo(() => ({ left: x - width / 2, top: y - height / 2, width, height }), [x, y, width, height]);
  return (
    <Animated.View ref={viewRef as never} collapsable={false} testID={testID} style={[styles.abs, frame, style, move]}>
      {body !== undefined && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, flip]}>
          {body}
        </Animated.View>
      )}
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
