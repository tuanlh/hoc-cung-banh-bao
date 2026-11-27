import { create } from 'zustand';
import { loadVersioned, storage } from '../storage';

/**
 * CameraConsent (data-model.md): lựa chọn của phụ huynh về camera trước trong cuộc gọi cô giáo.
 * Khoá MMKV riêng `teacherCallPrefs`; KHÔNG chứa dữ liệu camera; quyền CAMERA của hệ điều hành không lưu ở đây.
 */
export interface TeacherCallPrefs {
  schemaVersion: 1;
  /** Công tắc phụ huynh; mặc định true (QĐ-5) nhưng chỉ có hiệu lực khi đã đồng ý (consentVersion hợp lệ). */
  cameraEnabled: boolean;
  /** Phiên bản nội dung đồng ý đã chấp nhận; null = chưa đồng ý. */
  consentVersion: number | null;
  consentedAt?: string;
  /**
   * Phiên bản đồng ý mà phụ huynh đã bỏ qua/từ chối khi được hỏi tại lúc gọi (yêu cầu người dùng 2026-11-22).
   * Ghi nhớ để không hỏi lại mỗi cuộc gọi; hỏi lại khi tăng CURRENT_CONSENT_VERSION.
   */
  declinedVersion?: number;
}

export const CURRENT_CONSENT_VERSION = 1;
export const PREFS_KEY = 'teacherCallPrefs';

export const defaultPrefs = (): TeacherCallPrefs => ({ schemaVersion: 1, cameraEnabled: true, consentVersion: null });

/** Giá trị không hợp lệ → mặc định (an toàn: consentVersion=null thì camera không bao giờ hiệu lực). */
export function sanitizePrefs(p: TeacherCallPrefs): TeacherCallPrefs {
  const d = defaultPrefs();
  const cameraEnabled = typeof p.cameraEnabled === 'boolean' ? p.cameraEnabled : d.cameraEnabled;
  const v = p.consentVersion;
  const consentVersion = typeof v === 'number' && Number.isInteger(v) && v >= 1 ? v : null;
  const consentedAt = consentVersion !== null && typeof p.consentedAt === 'string' && !Number.isNaN(Date.parse(p.consentedAt)) ? p.consentedAt : undefined;
  const dv = p.declinedVersion;
  const declinedVersion = typeof dv === 'number' && Number.isInteger(dv) && dv >= 1 ? dv : undefined;
  return { schemaVersion: 1, cameraEnabled, consentVersion, ...(consentedAt ? { consentedAt } : {}), ...(declinedVersion ? { declinedVersion } : {}) };
}

/**
 * Cần hỏi camera tại lúc gọi (qua Parent Gate)? Chỉ khi chưa đồng ý và chưa bỏ qua/từ chối ở phiên bản hiện tại.
 * Phụ huynh đã tắt công tắc (đã đồng ý) hoặc đã quyết định rồi → không hỏi lại.
 */
export const needsCameraDecision = (p: Pick<TeacherCallPrefs, 'consentVersion' | 'declinedVersion'>): boolean =>
  p.consentVersion !== CURRENT_CONSENT_VERSION && p.declinedVersion !== CURRENT_CONSENT_VERSION;

/** Camera hiệu lực = công tắc bật ∧ đã đồng ý đúng phiên bản hiện tại (QĐ-5). Chưa tính quyền OS. */
export const cameraAllowed = (p: Pick<TeacherCallPrefs, 'cameraEnabled' | 'consentVersion'>): boolean =>
  p.cameraEnabled && p.consentVersion === CURRENT_CONSENT_VERSION;

interface PrefsStore extends TeacherCallPrefs {
  /** Phụ huynh bấm Đồng ý (sau Parent Gate): ghi phiên bản + thời điểm, bật camera. */
  consent(now?: Date): void;
  /** Phụ huynh từ chối/bỏ qua: tắt camera, giữ consentVersion, ghi nhớ declinedVersion (không hỏi lại tại lúc gọi). */
  decline(): void;
  setCameraEnabled(on: boolean): void;
}

export const useTeacherCallPrefs = create<PrefsStore>((set, get) => {
  const save = (next: TeacherCallPrefs) => { storage.setJson(PREFS_KEY, next); set(next); };
  const current = (): TeacherCallPrefs => {
    const { schemaVersion, cameraEnabled, consentVersion, consentedAt, declinedVersion } = get();
    return { schemaVersion, cameraEnabled, consentVersion, ...(consentedAt ? { consentedAt } : {}), ...(declinedVersion ? { declinedVersion } : {}) };
  };
  return {
    ...sanitizePrefs(loadVersioned<TeacherCallPrefs>(PREFS_KEY, 1, defaultPrefs)),
    consent(now = new Date()) {
      save(sanitizePrefs({ ...current(), cameraEnabled: true, consentVersion: CURRENT_CONSENT_VERSION, consentedAt: now.toISOString() }));
    },
    decline() { save(sanitizePrefs({ ...current(), cameraEnabled: false, declinedVersion: CURRENT_CONSENT_VERSION })); },
    setCameraEnabled(on) { save(sanitizePrefs({ ...current(), cameraEnabled: on })); },
  };
});

/** Hook tiện: camera hiệu lực (chưa tính quyền OS). */
export const useCameraAllowed = (): boolean => useTeacherCallPrefs((s) => cameraAllowed(s));
