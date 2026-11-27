import React from 'react';
import { Animated, StyleSheet } from 'react-native';

/** Lớp mờ đen khi xoay (T289). `opacity` do useCallOrientation điều khiển; không chặn chạm. */
export function CallTransition({ opacity }: { opacity: Animated.Value }) {
  return <Animated.View pointerEvents="none" testID="call-transition" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity }]} />;
}
