import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from './theme';
import { toStage } from './viewport';

export interface HoldButtonProps {
  /** Thời gian giữ (giây). */
  seconds: number;
  onComplete: () => void;
  size?: number;
  /** Mở rộng vùng bấm quanh nút (dp) mà không đổi kích thước hiển thị. */
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  testID?: string;
  /** Khoá: không nhận chạm/giữ, không hiệu ứng. */
  disabled?: boolean;
}

/** Ngoại lệ long-press duy nhất (nút phụ huynh 3s; Home/Back đã chuyển sang chạm đơn `NavButton`): có vòng tiến trình khi giữ. */
export function HoldButton({ seconds, onComplete, size = theme.touch.min, hitSlop, style, children, testID, disabled }: HoldButtonProps) {
  const progress = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [holding, setHolding] = useState(false);
  // Giữ đủ giờ thì gọi onComplete NGAY (không cần nhấc tay), đúng một lần; nhấc tay chỉ reset.
  //
  // KHÔNG dùng Pressable/JS responder ở đây: onComplete thường chuyển màn (navRef.reset) khi ngón tay còn đè,
  // nút bị gỡ trước khi nhấc tay. Trên Fabric, touchEnd của view đã bị xoá bị bỏ (không còn EventEmitter) nên
  // ResponderEventPlugin giữ responderInst cũ "treo". Cú chạm kế tiếp ở màn mới chỉ được hỏi
  // onStartShouldSetResponder từ tổ tiên chung của responder cũ và đích mới (hoặc không ai) -> thẻ ở màn mới
  // không nhận responder, cú chạm đầu bị nuốt; touchEnd của nó mới nhả responder treo nên cú thứ hai mới ăn.
  // Dùng sự kiện chạm thô (onTouchStart/End/Cancel, sự kiện bubble, không giành responder) thì không có gì để treo.
  const fired = useRef(false);
  const holdingRef = useRef(false);
  const startPt = useRef<{ x: number; y: number } | undefined>(undefined);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const cancel = () => {
    holdingRef.current = false;
    startPt.current = undefined;
    if (timer.current) clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
    if (fired.current) {
      fired.current = false;
      progress.setValue(0);
      return;
    }
    Animated.timing(progress, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  };
  const start = () => {
    fired.current = false;
    holdingRef.current = true;
    setHolding(true);
    Animated.timing(progress, { toValue: 1, duration: seconds * 1000, useNativeDriver: false }).start();
    timer.current = setTimeout(() => {
      timer.current = undefined;
      if (fired.current) return;
      fired.current = true;
      setTimeout(() => onCompleteRef.current(), 0);
    }, seconds * 1000);
  };
  useEffect(() => {
    if (disabled) {
      fired.current = false;
      cancel();
    }
  }, [disabled]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const point = (e: GestureResponderEvent) => {
    const n = e?.nativeEvent;
    return n && typeof n.pageX === 'number' && typeof n.pageY === 'number' ? { x: n.pageX, y: n.pageY } : undefined;
  };
  const onTouchStart = (e: GestureResponderEvent) => {
    if (disabled || holdingRef.current) return; // ngón thứ hai trên nút: bỏ qua
    startPt.current = point(e);
    start();
  };
  // Trượt ngón ra xa (như Pressable ra khỏi vùng giữ) thì huỷ.
  const moveLimit = size / 2 + (hitSlop ?? 0) + 20;
  const onTouchMove = (e: GestureResponderEvent) => {
    if (!holdingRef.current || fired.current) return;
    const p = point(e);
    const s = startPt.current;
    if (p && s && toStage(Math.hypot(p.x - s.x, p.y - s.y)) > moveLimit) cancel();
  };
  const onTouchEnd = () => {
    if (holdingRef.current || fired.current) cancel();
  };

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View
      testID={testID}
      collapsable={false}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: holding }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      style={[styles.base, { width: size, height: size }, style]}
    >
      {children}
      <View style={styles.track} pointerEvents="none">
        <Animated.View style={[styles.fill, { width }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius, overflow: 'hidden' },
  track: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 6, backgroundColor: 'rgba(0,0,0,0.1)' },
  fill: { height: 6, backgroundColor: theme.colors.primary },
});
