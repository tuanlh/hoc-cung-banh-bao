import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CameraView } from 'expo-camera';

/**
 * PiP camera trước (~96×128 dp), chỉ hiển thị xem trước: KHÔNG chụp/quay/đọc khung hình.
 * Vị trí do CallScreen đặt; lỗi mở camera (app khác đang dùng) → báo lên để tắt PiP, im lặng.
 */
export function CameraPip({ onError }: { onError?(): void }) {
  return (
    <View style={styles.frame} pointerEvents="none" testID="call-pip">
      <CameraView style={StyleSheet.absoluteFill} facing="front" mirror onMountError={onError} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, borderRadius: 14, borderWidth: 3, borderColor: '#FFFFFF', overflow: 'hidden', backgroundColor: '#000' },
});
