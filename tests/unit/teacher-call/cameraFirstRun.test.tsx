import React from 'react';
import { Pressable, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ResolvedTeacherCall } from '../../../src/core/teacher-call/manifest';
import { defaultPrefs, useTeacherCallPrefs } from '../../../src/core/teacher-call/prefs';
import { ConsentScreen } from '../../../src/features/parent-zone/teacher-call';
import { TeacherCallFlow } from '../../../src/features/teacher-call/TeacherCallFlow';

jest.mock('../../../src/features/teacher-call/hooks/useCallOrientation', () => {
  const api = { opacity: { value: 0 }, enterPortrait: async () => {}, restoreLandscape: async () => {} };
  return { useCallOrientation: () => api };
});
jest.mock('../../../src/features/teacher-call/CallEndedScreen', () => ({ CallEndedScreen: () => null }));
jest.mock('../../../src/features/teacher-call/CallTransition', () => ({ CallTransition: () => null }));
jest.mock('../../../src/features/teacher-call/IncomingCallScreen', () => {
  const { Pressable: P } = require('react-native');
  return { IncomingCallScreen: ({ onAccept }: { onAccept(): void }) => <P testID="accept" onPress={onAccept} /> };
});
jest.mock('../../../src/features/teacher-call/CallScreen', () => {
  const { View: V } = require('react-native');
  return { CallScreen: ({ pip }: { pip?: React.ReactNode }) => <V testID="call-screen">{pip}</V> };
});

// eslint-disable-next-line @typescript-eslint/no-var-requires
const cam = require('expo-camera').__state as {
  permission: { granted: boolean; canAskAgain: boolean; status: string }; request: jest.Mock;
};

const MockGate = ({ onPass }: { onPass(): void }) => (
  <View><Pressable testID="gate-pass" onPress={onPass} /></View>
);
const call = { topicId: 'hello', source: 1, poster: 2, propCues: [], durationMs: 180_000, goodbyeAtMs: 170_000 } as unknown as ResolvedTeacherCall;
const press = async (id: string) => {
  const el = await screen.findByTestId(id);
  await act(async () => { await fireEvent.press(el); });
};

describe('cuộc gọi đầu tiên, chưa có quyền camera', () => {
  beforeEach(() => {
    useTeacherCallPrefs.setState({ ...defaultPrefs(), consentedAt: undefined, declinedVersion: undefined });
    cam.permission = { granted: false, canAskAgain: true, status: 'undetermined' };
    cam.request.mockReset();
    cam.request.mockImplementation(async () => {
      cam.permission = { granted: true, canAskAgain: true, status: 'granted' };
      return cam.permission;
    });
  });

  it('cấp quyền ngay trong luồng → khung camera hiện luôn ở cuộc gọi đó', async () => {
    const h = await render(<TeacherCallFlow call={call} onDone={() => {}} ParentGate={MockGate} ConsentScreen={ConsentScreen} />);
    await press('accept');
    await press('gate-pass');
    await press('consent-agree');
    expect(await screen.findByTestId('call-screen')).toBeTruthy();
    expect(await screen.findByTestId('call-pip')).toBeTruthy();
    await h.unmount();
  });

  it('hệ điều hành từ chối → cuộc gọi vẫn chạy, không có khung camera', async () => {
    cam.request.mockImplementation(async () => {
      cam.permission = { granted: false, canAskAgain: true, status: 'denied' };
      return cam.permission;
    });
    const h = await render(<TeacherCallFlow call={call} onDone={() => {}} ParentGate={MockGate} ConsentScreen={ConsentScreen} />);
    await press('accept');
    await press('gate-pass');
    await press('consent-agree');
    expect(await screen.findByTestId('call-screen')).toBeTruthy();
    expect(screen.queryByTestId('call-pip')).toBeNull();
    await h.unmount();
  });
});
