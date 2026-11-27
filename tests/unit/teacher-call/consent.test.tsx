import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { CameraSettings } from '../../../src/features/parent-zone/teacher-call';
import { CONSENT_TEXT } from '../../../src/features/parent-zone/teacher-call/ConsentScreen';
import { CURRENT_CONSENT_VERSION, defaultPrefs, useTeacherCallPrefs } from '../../../src/core/teacher-call/prefs';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const cam = require('expo-camera').__state as {
  permission: { granted: boolean; canAskAgain: boolean; status: string } | null; available: boolean; request: jest.Mock;
};

beforeEach(() => {
  useTeacherCallPrefs.setState({ ...defaultPrefs(), consentedAt: undefined });
  cam.permission = { granted: false, canAskAgain: true, status: 'undetermined' };
  cam.available = true;
  cam.request.mockClear();
});

const press = async (id: string) => { await fireEvent.press(await screen.findByTestId(id)); };

describe('CameraSettings / đồng ý camera', () => {
  it('chưa đồng ý: hiện "chờ xác nhận", không xin quyền OS', async () => {
    await render(<CameraSettings />);
    expect(await screen.findByTestId('camera-pending')).toBeTruthy();
    expect(screen.queryByTestId('camera-toggle')).toBeNull();
    expect(cam.request).not.toHaveBeenCalled();
    expect(screen.getByTestId('ai-notice')).toBeTruthy();
  });

  it('Đồng ý: ghi prefs RỒI mới xin quyền', async () => {
    await render(<CameraSettings />);
    await press('camera-open-consent');
    expect(await screen.findByText(CONSENT_TEXT)).toBeTruthy();
    cam.request.mockImplementationOnce(async () => {
      expect(useTeacherCallPrefs.getState().consentVersion).toBe(CURRENT_CONSENT_VERSION);
      return cam.permission;
    });
    await act(async () => { await fireEvent.press(await screen.findByTestId('consent-agree')); });
    expect(cam.request).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('camera-toggle')).toBeTruthy();
  });

  it('Không: tắt camera, không xin quyền', async () => {
    await render(<CameraSettings />);
    await press('camera-open-consent');
    await press('consent-refuse');
    expect(useTeacherCallPrefs.getState().cameraEnabled).toBe(false);
    expect(cam.request).not.toHaveBeenCalled();
    expect(await screen.findByTestId('camera-pending')).toBeTruthy();
  });

  it('đã đồng ý: công tắc tắt/bật, hiện trạng thái quyền và nút Cấp quyền', async () => {
    useTeacherCallPrefs.getState().consent();
    await render(<CameraSettings />);
    await press('camera-toggle');
    expect(useTeacherCallPrefs.getState().cameraEnabled).toBe(false);
    await press('camera-toggle');
    expect(useTeacherCallPrefs.getState().cameraEnabled).toBe(true);
    await press('camera-request');
    expect(cam.request).toHaveBeenCalledTimes(1);
  });

  it('quyền bị chặn: có nút mở Cài đặt', async () => {
    useTeacherCallPrefs.getState().consent();
    cam.permission = { granted: false, canAskAgain: false, status: 'denied' };
    const spy = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await render(<CameraSettings />);
    await press('camera-open-settings');
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('consentVersion cũ (tăng phiên bản) → yêu cầu đồng ý lại', async () => {
    useTeacherCallPrefs.setState({ cameraEnabled: true, consentVersion: CURRENT_CONSENT_VERSION - 1 || 99 });
    await render(<CameraSettings />);
    expect(await screen.findByTestId('camera-pending')).toBeTruthy();
  });
});
