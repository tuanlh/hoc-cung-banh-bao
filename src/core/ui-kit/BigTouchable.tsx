import React, { useCallback, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from './theme';

export const DEBOUNCE_MS = 250;

export interface BigTouchableProps {
  onPress?: () => void;
  size?: number;
  primary?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  /** Lớp phủ đúng vùng chạm thật, KHÔNG co theo hiệu ứng nhấn (vd QaTarget của vùng chạm vừa đúng cỡ tối thiểu). */
  overlay?: React.ReactNode;
}

/** Âm chạm được app-shell chèn vào để ui-kit không phụ thuộc AudioManager. */
let tapSfx: (() => void) | undefined;
export const setTapSfx = (fn: () => void) => {
  tapSfx = fn;
};

/** Hiệu ứng chạm: nhấn lún nhẹ rồi nảy đàn hồi 0.92 -> 1.06 -> 1. */
export function bounce(v: Animated.Value) {
  Animated.sequence([
    Animated.timing(v, { toValue: 0.92, duration: 55, useNativeDriver: true }),
    Animated.spring(v, { toValue: 1, friction: 4, tension: 210, useNativeDriver: true }),
  ]).start();
}

export function BigTouchable({
  onPress, size, primary, style, children, disabled, testID, accessibilityLabel, overlay,
}: BigTouchableProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const last = useRef(0);
  const flat = StyleSheet.flatten(style) ?? {};
  const min = Math.max(size ?? 0, primary ? theme.touch.primary : theme.touch.min);
  const radius = typeof flat.borderRadius === 'number' ? flat.borderRadius : theme.radius;
  const hasBg = typeof flat.backgroundColor === 'string' && flat.backgroundColor !== 'transparent';

  useEffect(() => () => scale.stopAnimation(), [scale]);

  const handlePressIn = useCallback(() => {
    if (disabled) return;
    Animated.spring(scale, { toValue: 0.94, friction: 6, tension: 260, useNativeDriver: true }).start();
  }, [disabled, scale]);

  const handlePressOut = useCallback(() => {
    if (disabled) return;
    Animated.spring(scale, { toValue: 1, friction: 5, tension: 200, useNativeDriver: true }).start();
  }, [disabled, scale]);

  const handle = useCallback(() => {
    const now = Date.now();
    if (now - last.current < DEBOUNCE_MS) return; // debounce 250ms
    last.current = now;
    bounce(scale);
    tapSfx?.();
    onPress?.();
  }, [onPress, scale]);

  return (
    // Pressable mang đúng kích thước thẻ nhìn thấy (không phụ thuộc kích thước nội dung của View con đang scale):
    // toàn bộ thẻ, kể cả rìa/góc bo, đều nhận chạm.
    <Pressable
      onPress={handle}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={{ width: flat.width, height: flat.height, minWidth: min, minHeight: min }}
    >
      <Animated.View
        testID={testID ? `${testID}-box` : undefined}
        style={[styles.base, { minWidth: min, minHeight: min }, style, { transform: [{ scale }] }]}
      >
        {hasBg && (
          <View pointerEvents="none" style={[styles.toyOverlay, { borderRadius: radius }]}>
            <View style={styles.topGloss} />
            <View style={styles.bottomLip} />
          </View>
        )}
        {children}
      </Animated.View>
      {overlay}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius },
  toyOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  topGloss: {
    position: 'absolute',
    top: 4,
    left: '12%',
    right: '12%',
    height: '22%',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  bottomLip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 6,
    backgroundColor: theme.colors.cardLip,
  },
});
