import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({
  content: { lesson: () => ({ id: 'l1', script: { intro: 'vi/i', prompt: 'vi/p' } }) },
}));
jest.mock('../../../src/games/engine', () => ({
  INTRO_MAX_MS: 8000,
  GameHost: ({ onComplete, onExit }: { onComplete(): void; onExit(): void }) => {
    const { Pressable: P } = jest.requireActual('react-native');
    const R = jest.requireActual('react');
    return R.createElement(R.Fragment, null,
      R.createElement(P, { testID: 'done', onPress: onComplete }),
      R.createElement(P, { testID: 'exit', onPress: onExit }));
  },
}));

import { AudioManager } from '../../../src/core/audio';
import { LegacyGameRoute } from '../../../src/features/lesson';

const play = AudioManager.play as unknown as jest.Mock;

beforeEach(() => {
  play.mockReset();
});

test('xong game: chuyển thẳng sang Celebration, không phát outro thoại', async () => {
  const onDone = jest.fn();
  await render(<LegacyGameRoute lessonId="l1" onDone={onDone} onExit={jest.fn()} />);
  await fireEvent.press(screen.getByTestId('done'));
  expect(play).not.toHaveBeenCalled();
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('thoát game: gọi onExit, không gọi onDone', async () => {
  const onDone = jest.fn();
  const onExit = jest.fn();
  await render(<LegacyGameRoute lessonId="l1" onDone={onDone} onExit={onExit} />);
  await fireEvent.press(screen.getByTestId('exit'));
  expect(onExit).toHaveBeenCalledTimes(1);
  expect(onDone).not.toHaveBeenCalled();
});
