import React, { useEffect, useRef } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

/** Lắc nhẹ trung tính mỗi khi `trigger` tăng (phản hồi "chưa đúng", không phải chê). */
export function Wiggle({ trigger, style, children }: { trigger: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!trigger) return;
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 80, useNativeDriver: true }),
      Animated.timing(v, { toValue: -1, duration: 120, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 80, useNativeDriver: true }),
    ]).start();
  }, [trigger, v]);
  const rotate = v.interpolate({ inputRange: [-1, 1], outputRange: ['-9deg', '9deg'] });
  return <Animated.View style={[style, { transform: [{ rotate }] }]}>{children}</Animated.View>;
}

/** Giá trị lò xo 0 → 1 khi `on` bật (vật nảy ra, ló lên, bay đi). */
export function useSpringTo(on: boolean, { friction = 6, tension = 60 }: { friction?: number; tension?: number } = {}) {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: on ? 1 : 0, friction, tension, useNativeDriver: true }).start();
  }, [on, v, friction, tension]);
  return v;
}
