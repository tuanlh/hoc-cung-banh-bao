import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { CURRENT_CONSENT_VERSION, cameraAllowed, defaultPrefs, needsCameraDecision, useTeacherCallPrefs } from '../../../src/core/teacher-call/prefs';
import { ConsentScreen } from '../../../src/features/parent-zone/teacher-call';
import { CameraDecision, CAMERA_CONSENT_CAP_MS, CAMERA_GATE_TIMEOUT_MS } from '../../../src/features/teacher-call/CameraDecision';

const MockGate = ({ onPass, onFail, timeoutMs }: { onPass(): void; onFail(): void; timeoutMs?: number }) => (
  <View testID="parent-gate">
    <Text testID="gate-timeout">{String(timeoutMs)}</Text>
    <Pressable testID="gate-pass" onPress={onPass} />
    <Pressable testID="gate-fail" onPress={onFail} />
  </View>
);

// eslint-disable-next-line @typescript-eslint/no-var-requires
const cam = require('expo-camera').__state as {
  permission: { granted: boolean; canAskAgain: boolean; status: string } | null; request: jest.Mock;
};
const prefs = () => useTeacherCallPrefs.getState();

beforeEach(() => {
  useTeacherCallPrefs.setState({ ...defaultPrefs(), consentedAt: undefined, declinedVersion: undefined });
  cam.permission = { granted: false, canAskAgain: true, status: 'undetermined' };
  cam.request.mockClear();
});

describe('needsCameraDecision', () => {
  it('lần đầu → cần hỏi', () => expect(needsCameraDecision(prefs())).toBe(true));
  it('đã đồng ý → không hỏi lại (kể cả phụ huynh tắt công tắc)', () => {
    prefs().consent();
    prefs().setCameraEnabled(false);
    expect(needsCameraDecision(prefs())).toBe(false);
  });
  it('đã từ chối/bỏ qua → không hỏi lại; tăng consentVersion → hỏi lại', () => {
    prefs().decline();
    expect(needsCameraDecision(prefs())).toBe(false);
    expect(needsCameraDecision({ consentVersion: null, declinedVersion: CURRENT_CONSENT_VERSION - 1 })).toBe(true);
    expect(needsCameraDecision({ consentVersion: CURRENT_CONSENT_VERSION - 1, declinedVersion: undefined })).toBe(true);
  });
  it('phụ huynh bật lại trong khu phụ huynh (consent) sau khi từ chối → camera hiệu lực', () => {
    prefs().decline();
    prefs().consent();
    expect(cameraAllowed(prefs())).toBe(true);
  });
});

describe('CameraDecision (xin camera tại lúc gọi)', () => {
  it('lần đầu cấp: Parent Gate → đồng ý → xin quyền OS → onDone', async () => {
    const onDone = jest.fn();
    await render(<CameraDecision onDone={onDone} ParentGate={MockGate} ConsentScreen={ConsentScreen} />);
    expect((await screen.findByTestId('gate-timeout')).props.children).toBe(String(CAMERA_GATE_TIMEOUT_MS));
    expect(onDone).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByTestId('gate-pass'));
    expect(onDone).not.toHaveBeenCalled(); // bé chưa tự "Đồng ý" được: còn màn đồng ý
    await act(async () => { await fireEvent.press(await screen.findByTestId('consent-agree')); });
    expect(cam.request).toHaveBeenCalledTimes(1);
    expect(prefs().consentVersion).toBe(CURRENT_CONSENT_VERSION);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('phụ huynh bấm Không → không xin quyền, ghi nhớ từ chối, cuộc gọi tiếp tục', async () => {
    const onDone = jest.fn();
    await render(<CameraDecision onDone={onDone} ParentGate={MockGate} ConsentScreen={ConsentScreen} />);
    await fireEvent.press(await screen.findByTestId('gate-pass'));
    await fireEvent.press(await screen.findByTestId('consent-refuse'));
    expect(cam.request).not.toHaveBeenCalled();
    expect(prefs().cameraEnabled).toBe(false);
    expect(needsCameraDecision(prefs())).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('nút "để sau" (icon) → bỏ qua, ghi nhớ, không xin quyền', async () => {
    const onDone = jest.fn();
    await render(<CameraDecision onDone={onDone} ParentGate={MockGate} ConsentScreen={ConsentScreen} />);
    await fireEvent.press(await screen.findByTestId('camera-skip'));
    expect(cam.request).not.toHaveBeenCalled();
    expect(needsCameraDecision(prefs())).toBe(false);
    expect(cameraAllowed(prefs())).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('không qua cổng (sai/hết giờ → onFail) → bỏ qua êm, ghi nhớ', async () => {
    const onDone = jest.fn();
    await render(<CameraDecision onDone={onDone} ParentGate={MockGate} ConsentScreen={ConsentScreen} />);
    await fireEvent.press(await screen.findByTestId('gate-fail'));
    expect(needsCameraDecision(prefs())).toBe(false);
    expect(cameraAllowed(prefs())).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('qua cổng nhưng bỏ đi quá trần ở màn đồng ý → bỏ qua, onDone đúng một lần', async () => {
    jest.useFakeTimers();
    try {
      const onDone = jest.fn();
      await render(<CameraDecision onDone={onDone} ParentGate={MockGate} ConsentScreen={ConsentScreen} />);
      await fireEvent.press(await screen.findByTestId('gate-pass'));
      await act(async () => { jest.advanceTimersByTime(CAMERA_CONSENT_CAP_MS + 100); });
      expect(onDone).toHaveBeenCalledTimes(1);
      expect(needsCameraDecision(prefs())).toBe(false);
      expect(cameraAllowed(prefs())).toBe(false);
    } finally { jest.useRealTimers(); }
  });

  it('OS đã "không hỏi lại" → đồng ý nhưng KHÔNG hiện lại hộp thoại', async () => {
    cam.permission = { granted: false, canAskAgain: false, status: 'denied' };
    const onDone = jest.fn();
    await render(<CameraDecision onDone={onDone} ParentGate={MockGate} ConsentScreen={ConsentScreen} />);
    await fireEvent.press(await screen.findByTestId('gate-pass'));
    await act(async () => { await fireEvent.press(await screen.findByTestId('consent-agree')); });
    expect(cam.request).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('quyền OS đã cấp sẵn → không xin lại', async () => {
    cam.permission = { granted: true, canAskAgain: true, status: 'granted' };
    await render(<CameraDecision onDone={jest.fn()} ParentGate={MockGate} ConsentScreen={ConsentScreen} />);
    await fireEvent.press(await screen.findByTestId('gate-pass'));
    await act(async () => { await fireEvent.press(await screen.findByTestId('consent-agree')); });
    expect(cam.request).not.toHaveBeenCalled();
  });

  it('thiếu ParentGate/ConsentScreen được tiêm → bỏ qua êm, không treo', async () => {
    const onDone = jest.fn();
    await render(<CameraDecision onDone={onDone} />);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(needsCameraDecision(prefs())).toBe(false);
  });
});
