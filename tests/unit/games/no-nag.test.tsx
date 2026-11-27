// Yêu cầu 2026-11-26: để yên không chạm thì mỗi màn chơi chỉ nhắc bằng giọng MỘT lần, app không bao giờ tự làm hộ,
// và không có lời giới thiệu/hướng dẫn nào chen trước câu của lượt.
import React from 'react';
import { View } from 'react-native';
import { render, act } from '@testing-library/react-native';
import { z } from 'zod';
import { mkLesson } from './helpers';

jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    preload: jest.fn(() => Promise.resolve()), play: jest.fn(() => Promise.resolve()), stopAll: jest.fn(),
    stopMusic: jest.fn(), stopVoice: jest.fn(), unload: jest.fn(),
  },
}));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { GameHost, registerGame, clearRegistry, type GameApi } from '../../../src/games/engine';
import { AudioManager } from '../../../src/core/audio';

const play = AudioManager.play as unknown as jest.Mock;
const voices = () => play.mock.calls.map((c) => String(c[0])).filter((r) => r.startsWith('vi/'));

let api!: GameApi;
const Idle = ({ api: a }: { api: GameApi }) => {
  api = a;
  const ref = React.useRef<React.ComponentRef<typeof View>>(null);
  React.useEffect(() => a.setHintTarget(ref, undefined, undefined, { itemId: 'a' }), [a]);
  return <View ref={ref} collapsable={false} />;
};

const lesson = mkLesson('drag-match', ['a']);

beforeEach(() => {
  jest.useFakeTimers();
  play.mockClear();
  clearRegistry();
  registerGame({ type: 'drag-match', paramsSchema: z.object({}), itemRules: { min: 1, max: 6, kinds: ['word'] }, Component: Idle } as never);
});
afterEach(() => jest.useRealTimers());

const tick = async (ms: number) => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
};
const mount = async () => {
  const onComplete = jest.fn();
  await render(<GameHost lesson={lesson} onComplete={onComplete} onExit={jest.fn()} />);
  await tick(10);
  return onComplete;
};

test('vào màn chơi: không phát lời giới thiệu hay hướng dẫn mẫu nào', async () => {
  await mount();
  await tick(4000);
  expect(voices()).toEqual([]);
});

test('để yên 5 phút: đúng một lần nhắc bằng giọng, không tự chuyển lượt, không ghi nhận đúng', async () => {
  const onComplete = await mount();
  await tick(5 * 60_000);
  expect(voices()).toEqual(['vi/p']);
  expect(play.mock.calls.some((c) => c[0] === 'sfx/ting')).toBe(false);
  expect(onComplete).not.toHaveBeenCalled();
});

test('chạm hoặc sang lượt mới rồi lại để yên: vẫn không nhắc lần thứ hai trong cùng màn chơi', async () => {
  await mount();
  await tick(6000);
  await act(async () => api.reportInteraction());
  await tick(60_000);
  await act(async () => api.setHintTarget({ current: null }, undefined, undefined, { itemId: 'b' }));
  await tick(60_000);
  expect(voices()).toEqual(['vi/p']);
});
