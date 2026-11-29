import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Text, TouchableOpacity } from 'react-native';

const mockLesson = {
  id: 'L1', topicId: 't', reward: 'st1', estimatedMinutes: 3,
  script: { intro: 'vi/intro' },
  games: [
    { gameType: 'tap-to-hear', params: {}, items: [], script: {} },
    { gameType: 'find-it', params: {}, items: [], script: {} },
    { gameType: 'memory-match', params: {}, items: [], script: {} },
  ],
};

jest.mock('../../../src/core/content', () => ({
  content: { lesson: () => mockLesson, topics: () => [{ id: 't', lessons: ['L1'] }] },
}));
jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn(() => Promise.resolve()) } }));
jest.mock('../../../src/core/session-timer', () => ({ useSessionState: () => 'running' }));
jest.mock('../../../src/core/qa', () => ({ qaEvent: jest.fn() }));
jest.mock('../../../src/games/engine/registry', () => ({ getGame: () => ({ estimatedSeconds: 60 }) }));
jest.mock('../../../src/features/lesson/TransitionScreen', () => {
  const R = require('react');
  const { TouchableOpacity: T, Text: X } = require('react-native');
  return {
    LessonStars: ({ completed }: { completed: number }) => R.createElement(X, { testID: 'star-row' }, `sao${completed}`),
    TransitionScreen: ({ completed, onDone }: { completed: number; onDone(): void }) =>
      R.createElement(T, { testID: 'transition', onPress: onDone }, R.createElement(X, null, `t${completed}`)),
  };
});
jest.mock('../../../src/games/engine', () => {
  const R = require('react');
  const { TouchableOpacity: T, Text: X } = require('react-native');
  return {
    INTRO_MAX_MS: 10,
    pickNoRepeat: (ids: string[]) => ids[0],
    withTimeout: (p: Promise<unknown>) => p.then(() => undefined),
    GameHost: ({ step, onComplete }: { step: { gameType: string }; onComplete(): void }) =>
      R.createElement(T, { testID: 'game', onPress: onComplete }, R.createElement(X, null, step.gameType)),
  };
});

import { AudioManager } from '../../../src/core/audio';
import { LessonPlayer } from '../../../src/features/lesson/LessonPlayer';
import { useProgress } from '../../../src/core/progress';
import { takeLessonResult } from '../../../src/features/lesson/lessonResult';

void Text; void TouchableOpacity;

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => {
  useProgress.getState().reset();
  (AudioManager.play as jest.Mock).mockClear();
});

describe('LessonPlayer', () => {
  it('chạy G1 → chuyển → G2 → chuyển → G3 → onDone thẳng (không phát outro), lưu 3 sao', async () => {
    const onDone = jest.fn();
    const { getByTestId, getByText } = await render(<LessonPlayer lessonId="L1" onDone={onDone} onExit={jest.fn()} />);
    expect(getByText('tap-to-hear')).toBeTruthy();
    await fireEvent.press(getByTestId('game'));
    expect(useProgress.getState().lessons.L1.bestStars).toBe(1);
    expect(getByText('t1')).toBeTruthy();
    await fireEvent.press(getByTestId('transition'));
    expect(getByText('find-it')).toBeTruthy();
    await fireEvent.press(getByTestId('game'));
    await fireEvent.press(getByTestId('transition'));
    expect(getByText('memory-match')).toBeTruthy();
    await fireEvent.press(getByTestId('game'));
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(AudioManager.play).not.toHaveBeenCalled();
    expect(useProgress.getState().lessons.L1.bestStars).toBe(3);
    const res = takeLessonResult('L1');
    expect(res?.stars).toBe(3);
    expect(res?.topicCompleted).toBe(true); // bài duy nhất của chủ đề 3 sao → cúp
  });

  it('mới xong 2/3 game rồi thoát: vào lại chơi từ G1, không mất sao (SC-014)', async () => {
    const first = await render(<LessonPlayer lessonId="L1" onDone={jest.fn()} onExit={jest.fn()} />);
    await fireEvent.press(first.getByTestId('game'));
    await fireEvent.press(first.getByTestId('transition'));
    await fireEvent.press(first.getByTestId('game'));
    await first.unmount();
    const again = await render(<LessonPlayer lessonId="L1" onDone={jest.fn()} onExit={jest.fn()} />);
    expect(again.getByText('tap-to-hear')).toBeTruthy();
    // Hàng sao trong game khớp game đang mở: G1 chưa có sao, dù sao cao nhất đã lưu là 2.
    expect(again.getByText('sao0')).toBeTruthy();
    expect(useProgress.getState().lessons.L1.bestStars).toBe(2);
    expect(useProgress.getState().lessons.L1.gamesDone).toEqual([false, false, false]);
    // Chơi lại: sau G1 sang G2 (không nhảy cóc), sao cao nhất vẫn là 2 cho tới khi xong đủ 3.
    await fireEvent.press(again.getByTestId('game'));
    await fireEvent.press(again.getByTestId('transition'));
    expect(again.getByText('find-it')).toBeTruthy();
    expect(again.getByText('sao1')).toBeTruthy();
    expect(useProgress.getState().lessons.L1.bestStars).toBe(2);
    await fireEvent.press(again.getByTestId('game'));
    await fireEvent.press(again.getByTestId('transition'));
    expect(again.getByText('sao2')).toBeTruthy();
    await fireEvent.press(again.getByTestId('game'));
    await flush();
    expect(useProgress.getState().lessons.L1).toMatchObject({ bestStars: 3, completedCount: 1 });
    expect(takeLessonResult('L1')?.newSticker).toBe('st1');
  });

  it('bài đã 3 sao: vào lại gọi resetRun, chơi từ G1, bestStars không giảm', async () => {
    for (const i of [0, 1, 2] as const) useProgress.getState().completeGame('L1', i);
    const { getByText } = await render(<LessonPlayer lessonId="L1" onDone={jest.fn()} onExit={jest.fn()} />);
    expect(getByText('tap-to-hear')).toBeTruthy();
    const rec = useProgress.getState().lessons.L1;
    expect(rec.gamesDone).toEqual([false, false, false]);
    expect(rec.bestStars).toBe(3);
  });
});
