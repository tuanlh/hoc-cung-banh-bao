import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { CallEndedScreen, CALL_END_SFX } from '../../../src/features/teacher-call/CallEndedScreen';
import { audio } from '../../../src/core/content/generated/assetMap.generated';

const mockAudio = { play: jest.fn(() => Promise.resolve()), isVoicePlaying: false };
jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    play: (...a: unknown[]) => (mockAudio.play as (...x: unknown[]) => Promise<void>)(...a),
    get isVoicePlaying() { return mockAudio.isVoicePlaying; },
  },
}));

describe('CallEndedScreen', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('icon-only (không chữ), tự gọi onDone sau durationMs', async () => {
    const onDone = jest.fn();
    await render(<CallEndedScreen poster={1} durationMs={2000} onDone={onDone} />);
    expect(screen.getByTestId('icon-hangup')).toBeTruthy();
    expect(screen.queryByText(/./)).toBeNull();
    await act(() => { jest.advanceTimersByTime(1999); });
    expect(onDone).not.toHaveBeenCalled();
    await act(() => { jest.advanceTimersByTime(1); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('1 s khi bé chạm kết thúc', async () => {
    const onDone = jest.fn();
    await render(<CallEndedScreen poster={1} durationMs={1000} onDone={onDone} />);
    await act(() => { jest.advanceTimersByTime(1000); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('ref sfx/call-end tồn tại trong assetMap', () => {
    expect(CALL_END_SFX).toBe('sfx/call-end');
    expect(typeof audio[CALL_END_SFX]).toBe('number');
  });

  it('phát tút khi không có giọng; không phát khi giọng đang nói', async () => {
    const play = mockAudio.play;
    play.mockClear();
    mockAudio.isVoicePlaying = false;
    const r = await render(<CallEndedScreen poster={1} durationMs={1000} onDone={jest.fn()} />);
    expect(play).toHaveBeenCalledWith(CALL_END_SFX, { channel: 'sfx' });
    r.unmount();
    play.mockClear();
    mockAudio.isVoicePlaying = true;
    await render(<CallEndedScreen poster={1} durationMs={1000} onDone={jest.fn()} />);
    expect(play).not.toHaveBeenCalled();
  });
});
