import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { hasFrontCameraAsync } from '../../../core/teacher-call/cameraAvailability';
import { CURRENT_CONSENT_VERSION, useTeacherCallPrefs } from '../../../core/teacher-call/prefs';
import { theme } from '../../../core/ui-kit';
import { AiNotice } from './AiNotice';
import { ConsentScreen } from './ConsentScreen';
import { cameraPermissionStatus, PERMISSION_LABEL } from './permissionStatus';

/** Cài đặt camera cuộc gọi cô giáo (chỉ trong ParentZone, sau Parent Gate). */
export function CameraSettings() {
  const prefs = useTeacherCallPrefs();
  const [permission, requestPermission] = useCameraPermissions();
  const [hasCamera, setHasCamera] = useState<boolean | null>(null);
  const [showConsent, setShowConsent] = useState(false);

  useEffect(() => {
    let alive = true;
    hasFrontCameraAsync().then((ok) => alive && setHasCamera(ok));
    return () => { alive = false; };
  }, []);

  const consented = prefs.consentVersion === CURRENT_CONSENT_VERSION;
  const status = cameraPermissionStatus(permission, hasCamera);

  return (
    <View style={styles.box} testID="camera-settings">
      <Text style={styles.h2}>Camera trong cuộc gọi cô giáo</Text>
      {showConsent ? (
        <ConsentScreen onDone={() => setShowConsent(false)} />
      ) : !consented ? (
        <>
          <Text style={styles.p} testID="camera-pending">Chờ xác nhận: camera chưa hoạt động cho tới khi bạn đồng ý và cấp quyền.</Text>
          <Pressable testID="camera-open-consent" style={styles.btn} onPress={() => setShowConsent(true)}>
            <Text style={styles.btnText}>Xem và đồng ý</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Pressable testID="camera-toggle" style={styles.btn} onPress={() => prefs.setCameraEnabled(!prefs.cameraEnabled)}>
            <Text style={styles.btnText}>Camera: {prefs.cameraEnabled ? 'Bật' : 'Tắt'}</Text>
          </Pressable>
          <Text style={styles.p} testID="camera-permission-status">{PERMISSION_LABEL[status]}</Text>
          {status === 'undetermined' || status === 'denied' ? (
            <Pressable testID="camera-request" style={styles.btn} onPress={() => { void requestPermission(); }}>
              <Text style={styles.btnText}>Cấp quyền camera</Text>
            </Pressable>
          ) : null}
          {status === 'blocked' || status === 'denied' ? (
            <Pressable testID="camera-open-settings" style={styles.btn} onPress={() => { void Linking.openSettings(); }}>
              <Text style={styles.btnText}>Mở Cài đặt</Text>
            </Pressable>
          ) : null}
        </>
      )}
      <AiNotice />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  h2: { fontSize: 24, fontWeight: '700', color: theme.colors.ink, marginTop: 16 },
  p: { fontSize: 18, color: theme.colors.ink },
  btn: { alignSelf: 'flex-start', backgroundColor: theme.colors.primary, paddingVertical: 14, paddingHorizontal: 22, borderRadius: 16 },
  btnText: { color: theme.colors.white, fontSize: 20, fontWeight: '700' },
});
