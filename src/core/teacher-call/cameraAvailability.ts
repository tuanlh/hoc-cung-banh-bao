import { Platform } from 'react-native';
import { CameraView } from 'expo-camera';

/**
 * Máy có camera trước? `CameraView.isAvailableAsync` chỉ có trên web; trên Android/iOS native hàm này không tồn tại
 * và ném UnavailabilityError (gây lỗi QA: gate luôn tắt, không bao giờ có PiP). Native: nếu hàm báo rõ thì tin,
 * nếu không có hàm/ném lỗi thì coi là có camera — thiếu camera thật sẽ lộ ra ở onMountError và PiP tự tắt.
 */
export async function hasFrontCameraAsync(): Promise<boolean> {
  try {
    return !!(await CameraView.isAvailableAsync());
  } catch {
    return Platform.OS !== 'web';
  }
}
