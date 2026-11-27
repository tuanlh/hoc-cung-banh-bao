import React from 'react';
import { View } from 'react-native';

/** Ống nghe điện thoại vẽ bằng View (không chữ). `hangUp` xoay thành gác máy. */
export function PhoneIcon({ size = 56, color = '#fff', hangUp = false }: { size?: number; color?: string; hangUp?: boolean }) {
  const bar = { backgroundColor: color };
  return (
    <View
      testID={hangUp ? 'icon-hangup' : 'icon-phone'}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: hangUp ? '135deg' : '-45deg' }] }}
    >
      <View style={[bar, { width: size * 0.85, height: size * 0.24, borderRadius: size * 0.12 }]} />
      <View style={[bar, { position: 'absolute', left: size * 0.07, top: size * 0.22, width: size * 0.24, height: size * 0.34, borderRadius: size * 0.08 }]} />
      <View style={[bar, { position: 'absolute', right: size * 0.07, top: size * 0.22, width: size * 0.24, height: size * 0.34, borderRadius: size * 0.08 }]} />
    </View>
  );
}

/** Camera nhỏ trang trí (24–32 dp) khi PiP bật. */
export function CameraDecoIcon({ size = 28 }: { size?: number }) {
  return (
    <View testID="icon-camera" style={{ width: size, height: size * 0.7, flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: size * 0.65, height: size * 0.7, borderRadius: 4, backgroundColor: '#fff' }} />
      <View
        style={{
          width: 0, height: 0, borderTopWidth: size * 0.2, borderBottomWidth: size * 0.2, borderRightWidth: size * 0.3,
          borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: '#fff',
        }}
      />
    </View>
  );
}

/** Mũi tên "bỏ qua / để sau" (không chữ) vẽ bằng View. */
export function SkipIcon({ size = 28, color = '#6B7280' }: { size?: number; color?: string }) {
  return (
    <View
      testID="icon-skip"
      style={{
        width: 0, height: 0, borderTopWidth: size * 0.45, borderBottomWidth: size * 0.45, borderLeftWidth: size * 0.7,
        borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: color,
      }}
    />
  );
}
