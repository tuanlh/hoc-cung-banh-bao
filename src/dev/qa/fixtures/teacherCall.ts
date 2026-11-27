import type { QaLaunch } from '../../../core/qa';
import { useTeacherCallPrefs } from '../../../core/teacher-call/prefs';

/** Manifest hỏng mẫu: createTeacherCalls phải coi mọi chủ đề là không có cuộc gọi (fail-safe), không crash. */
export const BAD_MANIFESTS: Readonly<Record<string, unknown>> = {
  null: null,
  'wrong-version': { schemaVersion: 99, calls: {} },
  'calls-not-object': { schemaVersion: 1, calls: 'oops' },
  'call-missing-fields': { schemaVersion: 1, calls: { 'chu-de-1': { durationMs: 'x' } } },
};

/**
 * camera=on: giả lập phụ huynh đã đồng ý (prefs cameraEnabled + consentVersion hiện hành).
 * camera=off: tắt camera. Không đụng quyền hệ điều hành (hook gate chỉ đọc, không xin quyền).
 */
export function applyTeacherCallFixture(launch: QaLaunch): void {
  if (!launch.camera) return;
  const prefs = useTeacherCallPrefs.getState();
  if (launch.camera === 'on') prefs.consent();
  else prefs.setCameraEnabled(false);
}
