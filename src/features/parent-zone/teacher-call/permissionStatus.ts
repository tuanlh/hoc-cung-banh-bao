export type CameraPermissionStatus = 'granted' | 'denied' | 'blocked' | 'undetermined' | 'noCamera' | 'unknown';

interface PermissionLike { granted: boolean; canAskAgain: boolean; status?: string }

/** Trạng thái quyền OS để hiển thị cho phụ huynh (không lưu). */
export function cameraPermissionStatus(p: PermissionLike | null, hasCamera: boolean | null): CameraPermissionStatus {
  if (hasCamera === false) return 'noCamera';
  if (!p) return 'unknown';
  if (p.granted) return 'granted';
  if (p.status === 'undetermined' && p.canAskAgain) return 'undetermined';
  return p.canAskAgain ? 'denied' : 'blocked';
}

export const PERMISSION_LABEL: Record<CameraPermissionStatus, string> = {
  granted: 'Đã cấp quyền camera',
  denied: 'Chưa được cấp quyền camera',
  blocked: 'Quyền camera bị từ chối (hệ thống không hỏi lại). Hãy mở Cài đặt để cấp quyền',
  undetermined: 'Chưa cấp quyền camera',
  noCamera: 'Máy này không có camera trước',
  unknown: 'Đang kiểm tra quyền camera...',
};
