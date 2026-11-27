// Hệ quả ở GameHost khi AudioManager.play không bao giờ resolve (player lỗi):
//  - chuông 'ting' treo (không bao giờ resolve) -> busy vẫn nhả sau CORRECT_PAUSE_MS, chạm đúng lần 2 xử lý được
import React from 'react';
import { Pressable, View } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { z } from 'zod';
import { mkLesson } from './helpers';

jest.mock('../../../src/core/audio', () => ({
  AudioManager: { preload: jest.fn(), play: jest.fn(), stopAll: jest.fn(), stopMusic: jest.fn(), unload: jest.fn() },
}));
jest.mock('../../../src/core/content', () => ({
  assets: { image: () => 1, audio: () => 1, video: () => 1 },
}));

import { GameHost, registerGame, clearRegistry } from '../../../src/games/engine';
import { CORRECT_PAUSE_MS } from '../../../src/games/engine/GameHost';
import { AudioManager } from '../../../src/core/audio';

const play = AudioManager.play as unknown as jest.Mock;

const Fake = ({ api }: { api: { reportAnswer(c: boolean): Promise<void> } }) => (
  <View>
    <Pressable testID="right" onPress={() => void api.reportAnswer(true)} />
  </View>
);
const lesson = mkLesson('tap-to-hear', ['a']);
let hang: (ref: string) => boolean = () => false;

beforeEach(() => {
  jest.useFakeTimers();
  (AudioManager.preload as jest.Mock).mockImplementation(async () => {});
  play.mockImplementation((ref: string) => (hang(ref) ? new Promise(() => {}) : Promise.resolve()));
  clearRegistry();
  registerGame({
    type: 'tap-to-hear',
    paramsSchema: z.object({}),
    itemRules: { min: 1, max: 6, kinds: ['word'] },
    Component: Fake,
  } as never);
});
afterEach(() => jest.useRealTimers());

const tingCalls = () => play.mock.calls.filter((c) => c[0] === 'sfx/ting').length;
const praiseCalls = () => play.mock.calls.filter((c) => String(c[0]).startsWith('vi/praise')).length;

test('ting treo: không chờ phát xong, busy nhả sau CORRECT_PAUSE_MS, chạm đúng lần 2 xử lý được', async () => {
  hang = (r) => r === 'sfx/ting';
  await render(<GameHost lesson={lesson} onComplete={jest.fn()} onExit={jest.fn()} />);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(10);
  });
  await fireEvent.press(screen.getByTestId('right'));
  expect(tingCalls()).toBe(1);
  await fireEvent.press(screen.getByTestId('right')); // vẫn đang bận
  expect(tingCalls()).toBe(1);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(CORRECT_PAUSE_MS + 100);
  });
  await fireEvent.press(screen.getByTestId('right'));
  expect(tingCalls()).toBe(2);
  expect(praiseCalls()).toBe(0);
});
