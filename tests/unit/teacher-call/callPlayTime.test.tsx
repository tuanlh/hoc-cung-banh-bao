import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { getSessionTimer } from '../../../src/core/session-timer';
import type { ResolvedTeacherCall } from '../../../src/core/teacher-call/manifest';
import { eligibility } from '../../../src/core/teacher-call/eligibility';
import { CURRENT_CONSENT_VERSION, defaultPrefs, useTeacherCallPrefs } from '../../../src/core/teacher-call/prefs';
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
  return { CallScreen: () => <V testID="call-screen" /> };
});

const call = { topicId: 'hello', source: 1, poster: 2, propCues: [], durationMs: 180_000, goodbyeAtMs: 170_000 } as unknown as ResolvedTeacherCall;

describe('xem cuộc gọi khi chưa chơi game nào vẫn tính giờ chơi', () => {
  it('lời mời chưa nhận: phiên còn idle; nhận cuộc gọi: bắt đầu đếm, đủ lâu thì hết giờ và ô gọi khoá', async () => {
    useTeacherCallPrefs.setState({ ...defaultPrefs(), declinedVersion: CURRENT_CONSENT_VERSION });
    const t = getSessionTimer();
    t.newSession();
    const h = await render(<TeacherCallFlow call={call} onDone={() => {}} />);
    expect(t.state).toBe('idle');
    const accept = await screen.findByTestId('accept');
    await act(async () => { await fireEvent.press(accept); });
    expect(await screen.findByTestId('call-screen')).toBeTruthy();
    expect(t.state).toBe('active');
    const before = t.remainingMs;
    await act(async () => { t.tick(60_000); });
    expect(t.remainingMs).toBe(before - 60_000);
    await act(async () => { t.tick(t.remainingMs); });
    expect(t.state).toBe('ending');
    expect(eligibility(t.state, t.remainingMs, call.durationMs, true)).toBe(false);
    await h.unmount();
  });
});
