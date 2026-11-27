import { storage } from '../../../src/core/storage';
import {
  CURRENT_CONSENT_VERSION, PREFS_KEY, cameraAllowed, defaultPrefs, sanitizePrefs, useTeacherCallPrefs,
  type TeacherCallPrefs,
} from '../../../src/core/teacher-call/prefs';

const reset = () => useTeacherCallPrefs.setState({ ...defaultPrefs(), consentedAt: undefined, declinedVersion: undefined });
beforeEach(reset);

describe('defaultPrefs / cameraAllowed (QĐ-5)', () => {
  it('mặc định: bật nhưng chưa đồng ý nên camera KHÔNG hiệu lực', () => {
    expect(defaultPrefs()).toEqual({ schemaVersion: 1, cameraEnabled: true, consentVersion: null });
    expect(cameraAllowed(defaultPrefs())).toBe(false);
  });
  it('chỉ hiệu lực khi bật và đồng ý đúng phiên bản hiện tại', () => {
    expect(cameraAllowed({ cameraEnabled: true, consentVersion: CURRENT_CONSENT_VERSION })).toBe(true);
    expect(cameraAllowed({ cameraEnabled: false, consentVersion: CURRENT_CONSENT_VERSION })).toBe(false);
    expect(cameraAllowed({ cameraEnabled: true, consentVersion: CURRENT_CONSENT_VERSION + 1 })).toBe(false);
    expect(cameraAllowed({ cameraEnabled: true, consentVersion: 0 })).toBe(false);
  });
});

describe('sanitizePrefs', () => {
  it('giá trị hỏng thì về mặc định an toàn', () => {
    const bad = { schemaVersion: 1, cameraEnabled: 'yes', consentVersion: 'x', consentedAt: 5 } as unknown as TeacherCallPrefs;
    expect(sanitizePrefs(bad)).toEqual(defaultPrefs());
    expect(sanitizePrefs({ ...defaultPrefs(), consentVersion: -2 }).consentVersion).toBeNull();
    expect(sanitizePrefs({ ...defaultPrefs(), consentVersion: 1.5 }).consentVersion).toBeNull();
  });
  it('bỏ consentedAt khi chưa đồng ý hoặc ngày sai; giữ khi hợp lệ', () => {
    expect(sanitizePrefs({ ...defaultPrefs(), consentedAt: '2026-11-20T00:00:00.000Z' }).consentedAt).toBeUndefined();
    expect(sanitizePrefs({ ...defaultPrefs(), consentVersion: 1, consentedAt: 'không phải ngày' }).consentedAt).toBeUndefined();
    expect(sanitizePrefs({ ...defaultPrefs(), consentVersion: 1, consentedAt: '2026-11-20T00:00:00.000Z' }).consentedAt).toBe('2026-11-20T00:00:00.000Z');
  });
});

describe('useTeacherCallPrefs', () => {
  it('consent: ghi phiên bản + thời điểm, bật camera, lưu MMKV', () => {
    useTeacherCallPrefs.getState().setCameraEnabled(false);
    useTeacherCallPrefs.getState().consent(new Date('2026-11-20T10:00:00Z'));
    const s = useTeacherCallPrefs.getState();
    expect(s).toMatchObject({ cameraEnabled: true, consentVersion: CURRENT_CONSENT_VERSION, consentedAt: '2026-11-20T10:00:00.000Z' });
    expect(cameraAllowed(s)).toBe(true);
    expect(storage.getJson<TeacherCallPrefs>(PREFS_KEY)).toEqual({
      schemaVersion: 1, cameraEnabled: true, consentVersion: CURRENT_CONSENT_VERSION, consentedAt: '2026-11-20T10:00:00.000Z',
    });
  });
  it('decline: tắt camera, giữ consentVersion', () => {
    useTeacherCallPrefs.getState().consent();
    useTeacherCallPrefs.getState().decline();
    const s = useTeacherCallPrefs.getState();
    expect(s.cameraEnabled).toBe(false);
    expect(s.consentVersion).toBe(CURRENT_CONSENT_VERSION);
    expect(cameraAllowed(s)).toBe(false);
  });
  it('decline ghi declinedVersion (không hỏi lại tại lúc gọi); sanitize bỏ giá trị hỏng', () => {
    useTeacherCallPrefs.getState().decline();
    expect(storage.getJson<TeacherCallPrefs>(PREFS_KEY)!.declinedVersion).toBe(CURRENT_CONSENT_VERSION);
    expect(sanitizePrefs({ ...defaultPrefs(), declinedVersion: -1 }).declinedVersion).toBeUndefined();
    expect(sanitizePrefs({ ...defaultPrefs(), declinedVersion: 'x' as unknown as number }).declinedVersion).toBeUndefined();
  });
  it('tắt rồi bật công tắc không cần đồng ý lại', () => {
    useTeacherCallPrefs.getState().consent();
    useTeacherCallPrefs.getState().setCameraEnabled(false);
    useTeacherCallPrefs.getState().setCameraEnabled(true);
    expect(cameraAllowed(useTeacherCallPrefs.getState())).toBe(true);
  });
  it('bật công tắc khi chưa đồng ý vẫn không hiệu lực', () => {
    useTeacherCallPrefs.getState().setCameraEnabled(true);
    expect(cameraAllowed(useTeacherCallPrefs.getState())).toBe(false);
  });
  it('không lưu dữ liệu nào ngoài các trường đồng ý', () => {
    useTeacherCallPrefs.getState().consent();
    expect(Object.keys(storage.getJson<object>(PREFS_KEY)!).sort()).toEqual(['cameraEnabled', 'consentVersion', 'consentedAt', 'schemaVersion']);
  });
});
