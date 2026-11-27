import { renderHook, act } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { cameraGate, useCameraGate } from '../../../src/features/teacher-call/hooks/useCameraGate';
import { defaultPrefs, useTeacherCallPrefs, CURRENT_CONSENT_VERSION } from '../../../src/core/teacher-call/prefs';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const cam = require('expo-camera').__state as { permission: { granted: boolean; canAskAgain: boolean; status: string } | null; available: boolean };

const ok = { allowed: true, permissionGranted: true, hasFrontCamera: true, appActive: true, thermalSevere: false, mountError: false };

describe('cameraGate (hàm thuần)', () => {
  it('đủ điều kiện → bật', () => expect(cameraGate(ok)).toBe(true));
  it.each(['allowed', 'permissionGranted', 'hasFrontCamera', 'appActive'] as const)('thiếu %s → tắt', (k) => {
    expect(cameraGate({ ...ok, [k]: false })).toBe(false);
  });
  it('quá nhiệt hoặc lỗi mở camera → tắt', () => {
    expect(cameraGate({ ...ok, thermalSevere: true })).toBe(false);
    expect(cameraGate({ ...ok, mountError: true })).toBe(false);
  });
});

describe('useCameraGate', () => {
  beforeEach(() => {
    useTeacherCallPrefs.setState({ ...defaultPrefs(), consentedAt: undefined });
    cam.permission = { granted: true, canAskAgain: true, status: 'granted' };
    cam.available = true;
  });
  const consent = () => act(async () => { useTeacherCallPrefs.getState().consent(); });

  it('mặc định (chưa đồng ý) → không mở camera dù đã có quyền', async () => {
    const h = await renderHook(() => useCameraGate());
    expect(h.result.current.active).toBe(false);
  });
  it('đã đồng ý + quyền + có camera → bật; tắt công tắc → tắt ngay', async () => {
    await consent();
    const h = await renderHook(() => useCameraGate());
    await act(async () => {});
    expect(useTeacherCallPrefs.getState().consentVersion).toBe(CURRENT_CONSENT_VERSION);
    expect(h.result.current.active).toBe(true);
    await act(async () => { useTeacherCallPrefs.getState().setCameraEnabled(false); });
    expect(h.result.current.active).toBe(false);
  });
  it('chưa có quyền OS hoặc không có camera → tắt', async () => {
    await consent();
    cam.permission = { granted: false, canAskAgain: true, status: 'undetermined' };
    const a = await renderHook(() => useCameraGate());
    await act(async () => {});
    expect(a.result.current.active).toBe(false);
    cam.permission = { granted: true, canAskAgain: true, status: 'granted' };
    cam.available = false;
    const b = await renderHook(() => useCameraGate());
    await act(async () => {});
    expect(b.result.current.active).toBe(false);
  });
  it('native: isAvailableAsync không tồn tại (ném UnavailabilityError như Android thật) → vẫn coi là có camera', async () => {
    await consent();
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { CameraView } = require('expo-camera');
    CameraView.isAvailableAsync.mockImplementationOnce(async () => { throw new Error('The method or property expo-camera.isAvailableAsync is not available on android'); });
    const h = await renderHook(() => useCameraGate());
    await act(async () => {});
    expect(h.result.current.active).toBe(true);
  });
  it('lỗi mở camera → im lặng tắt PiP', async () => {
    await consent();
    const h = await renderHook(() => useCameraGate());
    await act(async () => {});
    expect(h.result.current.active).toBe(true);
    await act(async () => { h.result.current.reportError(); });
    expect(h.result.current.active).toBe(false);
  });
  it('app xuống nền → tắt, trở lại → bật', async () => {
    await consent();
    let handler: ((s: string) => void) | undefined;
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
      handler = fn;
      return { remove: jest.fn() };
    }) as never);
    const h = await renderHook(() => useCameraGate());
    await act(async () => {});
    await act(async () => { handler?.('background'); });
    expect(h.result.current.active).toBe(false);
    await act(async () => { handler?.('active'); });
    expect(h.result.current.active).toBe(true);
    spy.mockRestore();
  });
});
