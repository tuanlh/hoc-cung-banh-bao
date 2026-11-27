import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { hasFrontCameraAsync } from '../../../core/teacher-call/cameraAvailability';
import { cameraAllowed, useTeacherCallPrefs } from '../../../core/teacher-call/prefs';

export interface CameraGateInput {
  /** prefs.cameraEnabled ∧ consentVersion hợp lệ (cameraAllowed). */
  allowed: boolean;
  permissionGranted: boolean;
  hasFrontCamera: boolean;
  appActive: boolean;
  thermalSevere: boolean;
  mountError: boolean;
}

/** Gate PiP (plan.md): thiếu bất kỳ điều kiện nào → không PiP, không hộp thoại cho bé. */
export function cameraGate(i: CameraGateInput): boolean {
  return i.allowed && i.permissionGranted && i.hasFrontCamera && i.appActive && !i.thermalSevere && !i.mountError;
}

/**
 * Hook gate camera. KHÔNG bao giờ xin quyền ở đây (chỉ đọc trạng thái quyền; xin quyền chỉ ở ConsentScreen khu phụ huynh).
 * Quyền được ĐỌC LẠI mỗi khi `refreshKey` đổi hoặc app quay lại: mỗi `useCameraPermissions()` giữ trạng thái riêng, nên
 * quyền vừa cấp ở ConsentScreen (ngay trong cuộc gọi đầu tiên) không tự tới được gate này.
 * `thermalSevere` hiện luôn false (T248 chưa làm: chờ số đo Gate B).
 */
export function useCameraGate(refreshKey?: string, thermalSevere = false): { active: boolean; reportError(): void } {
  const allowed = useTeacherCallPrefs((s) => cameraAllowed(s));
  const [permission, , getPermission] = useCameraPermissions();
  const [hasCamera, setHasCamera] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const [mountError, setMountError] = useState(false);

  useEffect(() => {
    let alive = true;
    hasFrontCameraAsync().then((ok) => alive && setHasCamera(ok));
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    getPermission().catch(() => undefined); // chỉ đọc, không hiện hộp thoại
  }, [getPermission, refreshKey, appActive]);
  const reportError = useCallback(() => setMountError(true), []);

  const active = cameraGate({
    allowed, permissionGranted: !!permission?.granted, hasFrontCamera: hasCamera, appActive, thermalSevere, mountError,
  });
  return { active, reportError };
}
