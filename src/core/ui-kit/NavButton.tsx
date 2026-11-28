import React, { useRef } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from './theme';

export interface NavButtonProps {
  onPress: () => void;
  size?: number;
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  testID?: string;
  /** Khoá: không nhận chạm. */
  disabled?: boolean;
}

/** Chặn bấm đúp: hai lần chạm liên tiếp trong khoảng này chỉ tính một. */
export const NAV_DEBOUNCE_MS = 400;

/**
 * Nút phụ điều hướng (Home/Back): CHẠM ĐƠN để kích hoạt (quyết định người dùng 2026-11-28, thay giữ 1s/2s).
 * Kích hoạt khi nhấc tay (onPress) nên không có responder treo khi màn bị gỡ giữa lúc chạm.
 */
export function NavButton({ onPress, size = theme.touch.min, hitSlop, style, children, testID, disabled }: NavButtonProps) {
  const last = useRef(0);
  const handle = () => {
    const now = Date.now();
    if (now - last.current < NAV_DEBOUNCE_MS) return;
    last.current = now;
    onPress();
  };
  return (
    <Pressable
      testID={testID}
      hitSlop={hitSlop}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={handle}
      style={({ pressed }) => [styles.base, { width: size, height: size, opacity: pressed ? 0.7 : 1 }, style]}
    >
      <View pointerEvents="none">{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius, overflow: 'hidden' },
});
