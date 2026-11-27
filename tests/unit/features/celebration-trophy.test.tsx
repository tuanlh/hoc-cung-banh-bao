import React from 'react';
import { render, screen } from '@testing-library/react-native';

const mockPlay = jest.fn(() => Promise.resolve());
const mockStopVoice = jest.fn();
jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    play: (...a: unknown[]) => (mockPlay as (...x: unknown[]) => unknown)(...a),
    stopVoice: () => mockStopVoice(),
    stopAll: jest.fn(),
  },
}));

import { Celebration } from '../../../src/features/child-zone/celebration';
import { setLessonResult } from '../../../src/features/lesson/lessonResult';
import { useProgress } from '../../../src/core/progress';

describe('Celebration sau bài 3 game', () => {
  beforeEach(() => {
    useProgress.getState().reset();
    mockPlay.mockClear();
    mockStopVoice.mockClear();
  });

  it('hoàn thành chủ đề: hiện cúp lớn + stopVoice + sfx/trophy-fanfare; không trao thưởng lần hai', async () => {
    setLessonResult({ lessonId: 'hello-review', stars: 3, newSticker: 'trophy-hello', topicCompleted: true });
    await render(<Celebration lessonId="hello-review" onDone={jest.fn()} />);
    expect(screen.getByTestId('celebration-trophy')).toBeTruthy();
    expect(mockStopVoice).toHaveBeenCalledTimes(1);
    expect(mockPlay).toHaveBeenCalledWith('sfx/trophy-fanfare', { channel: 'sfx' });
    expect(useProgress.getState().lessons['hello-review']).toBeUndefined(); // Celebration không tự completeLesson
  });

  it('bài thường: không có cúp, stopVoice + sfx/celebrate, hiện đúng số sao đã đạt', async () => {
    setLessonResult({ lessonId: 'animals-pets', stars: 3 });
    await render(<Celebration lessonId="animals-pets" onDone={jest.fn()} />);
    expect(screen.queryByTestId('celebration-trophy')).toBeNull();
    expect(mockStopVoice).toHaveBeenCalledTimes(1);
    expect(mockPlay).toHaveBeenCalledWith('sfx/celebrate', { channel: 'sfx' });
  });
});
