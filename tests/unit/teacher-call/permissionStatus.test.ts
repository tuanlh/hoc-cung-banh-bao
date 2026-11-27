import { cameraPermissionStatus, PERMISSION_LABEL } from '../../../src/features/parent-zone/teacher-call/permissionStatus';

const p = (granted: boolean, canAskAgain: boolean, status: string) => ({ granted, canAskAgain, status });

describe('cameraPermissionStatus (T250)', () => {
  it('không có camera trước ưu tiên cao nhất', () => {
    expect(cameraPermissionStatus(p(true, true, 'granted'), false)).toBe('noCamera');
  });
  it('các trạng thái quyền OS', () => {
    expect(cameraPermissionStatus(null, true)).toBe('unknown');
    expect(cameraPermissionStatus(p(true, true, 'granted'), true)).toBe('granted');
    expect(cameraPermissionStatus(p(false, true, 'undetermined'), true)).toBe('undetermined');
    expect(cameraPermissionStatus(p(false, true, 'denied'), true)).toBe('denied');
    expect(cameraPermissionStatus(p(false, false, 'denied'), true)).toBe('blocked');
  });
  it('mọi trạng thái đều có nhãn tiếng Việt', () => {
    for (const k of Object.keys(PERMISSION_LABEL)) expect(PERMISSION_LABEL[k as keyof typeof PERMISSION_LABEL].length).toBeGreaterThan(5);
  });
});
