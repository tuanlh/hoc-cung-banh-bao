import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useInsets } from './hooks/useInsets';
import { formatCallClock } from '../../core/teacher-call/callClock';

/** Tên hiển thị của cô (hằng số app, tiếng Anh theo QĐ-9). */
export const TEACHER_NAME = 'Teacher Anna';

/** Thanh trên mờ: tên + đồng hồ mm:ss. Không nhận chạm. */
export function CallTopBar({ positionMs }: { positionMs: number }) {
  const insets = useInsets();
  return (
    <View pointerEvents="none" testID="call-topbar" style={[styles.bar, { paddingTop: insets.top + 8 }]}>
      <Text style={styles.name} allowFontScaling={false}>{TEACHER_NAME}</Text>
      <Text style={styles.clock} allowFontScaling={false} testID="call-clock">{formatCallClock(positionMs)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Gradient đen ~40% (xấp xỉ bằng nền đen trong suốt, không thêm thư viện).
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: 12, paddingHorizontal: 16, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  name: { color: '#fff', fontSize: 16, fontWeight: '600' },
  clock: { color: '#fff', fontSize: 14, marginTop: 2 },
});
