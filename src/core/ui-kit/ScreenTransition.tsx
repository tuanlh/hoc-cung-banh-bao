import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { useViewport } from './viewport';

export const SCREEN_TRANSITION_MS = 450;
/** Phòng khi onLayout không tới (vd. môi trường test): vẫn chạy hiệu ứng sau chừng này ms. */
const START_FALLBACK_MS = 800;

/** Hướng chuyển màn kế tiếp: 1 = đi tới (vào từ phải), -1 = quay lại (vào từ trái). */
let direction: 1 | -1 = 1;
export function setTransitionDirection(d: 1 | -1): void {
  direction = d;
}

/** false khi màn còn đang trượt vào; không có ScreenTransition bao ngoài thì coi như đã vào. */
const EnteredContext = createContext(true);
/** Màn đã vào hẳn chưa: chuyển động mà bé cần nhìn thấy chỉ nên bắt đầu sau đó. */
export const useScreenEntered = () => useContext(EnteredContext);

/**
 * Hiệu ứng vào màn bằng React Native Animated (không phụ thuộc animation native của navigator,
 * vốn không chạy tin cậy với navigation.reset): trượt từ cạnh + hiện dần + phóng nhẹ. KHÔNG chặn chạm.
 *
 * Quan trọng: KHÔNG bắt đầu animation ngay trong useEffect lúc mount. Màn mới (Lobby, Topic, Game...) dựng
 * nặng nên view native chỉ thực sự lên hình sau vài trăm ms; animation native-driver chạy theo đồng hồ
 * khung hình từ lúc start() nên phần lớn hiệu ứng đã trôi qua trước khi thấy được (đo trên emulator: khung
 * đầu tiên thấy màn mới đã đủ đậm, chỉ còn trượt ~10% bề rộng). Vì vậy chờ onLayout (view đã gắn vào cây
 * native) + 2 khung hình rồi mới start.
 */
export function ScreenTransition({ children }: { children: React.ReactNode }) {
  const { width } = useViewport();
  const dir = useRef(direction).current;
  const p = useRef(new Animated.Value(0)).current;
  const started = useRef(false);
  const [entered, setEntered] = useState(false);
  const raf = useRef<number | null>(null);

  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    Animated.timing(p, { toValue: 1, duration: SCREEN_TRANSITION_MS, easing: Easing.out(Easing.poly(4)), useNativeDriver: true }).start(
      ({ finished }) => {
        if (finished) setEntered(true);
      },
    );
  }, [p]);

  useEffect(() => {
    const t = setTimeout(start, START_FALLBACK_MS);
    return () => {
      clearTimeout(t);
      if (raf.current != null) cancelAnimationFrame(raf.current);
      p.stopAnimation();
    };
  }, [p, start]);

  const onLayout = useCallback(() => {
    if (started.current || raf.current != null) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = requestAnimationFrame(() => {
        raf.current = null;
        start();
      });
    });
  }, [start]);

  return (
    <Animated.View
      testID="screen-transition"
      onLayout={onLayout}
      style={[
        styles.fill,
        {
          opacity: p.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.92, 1] }),
          transform: [
            { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [dir * width * 0.45, 0] }) },
            { scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
          ],
        },
      ]}
    >
      <EnteredContext.Provider value={entered}>{children}</EnteredContext.Provider>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
