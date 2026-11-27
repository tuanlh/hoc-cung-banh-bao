import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { useTeacherCallPrefs } from '../../../core/teacher-call/prefs';
import { theme } from '../../../core/ui-kit';

export const CONSENT_TEXT = 'Camera chỉ hiện hình bé trên màn hình, không ghi, không lưu, không gửi.';
export const AI_TEXT = 'Video cuộc gọi do AI tạo ra; nhân vật cô giáo không phải người thật.';

/**
 * Màn đồng ý camera (luôn sau Parent Gate: từ khu phụ huynh hoặc từ luồng cuộc gọi lần đầu - CameraDecision).
 * Đồng ý: ghi prefs RỒI mới xin quyền OS (bé không bao giờ tự bấm). Không: tắt camera, ghi nhớ không hỏi lại.
 */
export function ConsentScreen({ onDone }: { onDone(): void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const agree = async () => {
    useTeacherCallPrefs.getState().consent();
    // Đã cấp, hoặc OS trả "không hỏi lại" → không hiện hộp thoại (phụ huynh đổi trong CameraSettings/Cài đặt).
    const skipOs = permission?.granted === true || (permission?.canAskAgain === false && permission?.status === 'denied');
    try {
      if (!skipOs) await requestPermission();
    } catch {
      // không xin được quyền: phụ huynh xem trạng thái ở CameraSettings
    }
    onDone();
  };
  const refuse = () => {
    useTeacherCallPrefs.getState().decline();
    onDone();
  };
  return (
    <View style={styles.box} testID="consent-screen">
      <Text style={styles.h}>Camera trong cuộc gọi cô giáo</Text>
      <Text style={styles.p}>{CONSENT_TEXT}</Text>
      <Text style={styles.p}>{AI_TEXT}</Text>
      <View style={styles.row}>
        <Pressable testID="consent-agree" style={styles.btn} onPress={agree}><Text style={styles.btnText}>Đồng ý</Text></Pressable>
        <Pressable testID="consent-refuse" style={[styles.btn, styles.alt]} onPress={refuse}><Text style={styles.btnText}>Không</Text></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10, padding: 16, borderRadius: 16, borderWidth: 2, borderColor: theme.colors.primary },
  h: { fontSize: 22, fontWeight: '700', color: theme.colors.ink },
  p: { fontSize: 18, color: theme.colors.ink },
  row: { flexDirection: 'row', gap: 12 },
  btn: { backgroundColor: theme.colors.primary, paddingVertical: 14, paddingHorizontal: 22, borderRadius: 16 },
  alt: { backgroundColor: '#6B7280' },
  btnText: { color: theme.colors.white, fontSize: 20, fontWeight: '700' },
});
