import React from 'react';
import { render, screen, act } from '@testing-library/react-native';
import { TransitionScreen, LessonStars, TRANSITION_MS, ROUND_WIN_SFX } from '../../../src/features/lesson/TransitionScreen';

jest.mock('../../../src/core/audio', () => ({
  AudioManager: { preload: jest.fn(() => Promise.resolve()), play: jest.fn(() => Promise.resolve()) },
}));

describe('TransitionScreen', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('~2s rồi onDone, không nút', async () => {
    const onDone = jest.fn();
    await render(<TransitionScreen completed={1} onDone={onDone} />);
    await act(async () => { jest.advanceTimersByTime(TRANSITION_MS - 50); });
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(100); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('timeScale rút ngắn thời gian', async () => {
    const onDone = jest.fn();
    await render(<TransitionScreen completed={1} onDone={onDone} timeScale={10} />);
    await act(async () => { jest.advanceTimersByTime(250); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('chờ preload xong mới onDone', async () => {
    const onDone = jest.fn();
    let resolve!: () => void;
    const preload = () => new Promise<void>((r) => { resolve = r; });
    await render(<TransitionScreen completed={2} onDone={onDone} preload={preload} />);
    await act(async () => { jest.advanceTimersByTime(TRANSITION_MS + 100); });
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => { resolve(); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('warm âm chúc mừng ngay khi vào màn rồi phát ở ~15% thời gian, không phát giọng nói', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { AudioManager } = require('../../../src/core/audio');
    AudioManager.preload.mockClear();
    AudioManager.play.mockClear();
    await render(<TransitionScreen completed={1} onDone={jest.fn()} />);
    expect(AudioManager.preload).toHaveBeenCalledWith([ROUND_WIN_SFX]);
    expect(AudioManager.play).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(TRANSITION_MS * 0.15 + 10); });
    expect(AudioManager.play).toHaveBeenCalledWith(ROUND_WIN_SFX, { channel: 'sfx' });
    await act(async () => { jest.advanceTimersByTime(TRANSITION_MS); });
    expect(AudioManager.play.mock.calls.every((c: string[]) => c[0].startsWith('sfx/'))).toBe(true);
  });
  it('LessonStars hiển thị đủ số sao', async () => {
    await render(<LessonStars completed={2} />);
    expect(screen.getAllByTestId('icon-star')).toHaveLength(2);
    expect(screen.getAllByTestId('icon-star-empty')).toHaveLength(1);
  });
});
