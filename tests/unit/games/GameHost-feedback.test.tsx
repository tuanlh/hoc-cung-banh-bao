import React from 'react';
import { StyleSheet, View } from 'react-native';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { z } from 'zod';

const mockPlayed: string[] = [];
let mockHold: { ref: string; release: () => void } | null = null;
jest.mock('../../../src/core/audio', () => ({
  AudioManager: { preload: jest.fn(), play: jest.fn(), stopAll: jest.fn(), stopMusic: jest.fn(), unload: jest.fn() },
}));
jest.mock('../../../src/core/content', () => ({
  assets: { image: () => 1, audio: () => 1, video: () => 1 },
}));

import { GameHost, defineLegacyGame, registerGame, clearRegistry, type GameDefinition } from '../../../src/games/engine';
import { FEEDBACK_SIZE } from '../../../src/core/ui-kit';
import { AudioManager } from '../../../src/core/audio';
import { mkItem, mkLesson } from './helpers';

import { Pressable } from 'react-native';

let wrongDone: Promise<void> | undefined;
const Fake: GameDefinition<object>['Component'] = ({ api }) => (
  <View>
    <Pressable testID="wrong" onPress={() => {
        wrongDone = api.reportAnswer(false, wrongItem);
      }} />
    <Pressable testID="right" onPress={() => void api.reportAnswer(true)} />
  </View>
);
const wrongItem = mkItem('wrongie');
const lesson = mkLesson('tap-to-hear', ['a']);

const mount = async () => {
  await render(<GameHost lesson={lesson} onComplete={jest.fn()} onExit={jest.fn()} />);
  await waitFor(() => expect(screen.getByTestId('right')).toBeTruthy());
  mockPlayed.length = 0;
};
const touch = async (name: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
  await fireEvent(screen.getByTestId('game-host'), name, { nativeEvent: { pageX: x, pageY: y } });
const markPos = (id: 'feedback-correct' | 'feedback-wrong') => {
  const s = StyleSheet.flatten(screen.getByTestId(id).props.style);
  return { x: s.left + FEEDBACK_SIZE / 2, y: s.top + FEEDBACK_SIZE / 2 };
};
const hasTing = () => mockPlayed.includes('sfx/ting');
const hasPraise = () => mockPlayed.some((r) => /praise/.test(r));

beforeEach(() => {
  wrongDone = undefined;
  mockPlayed.length = 0;
  mockHold = null;
  (AudioManager.preload as jest.Mock).mockImplementation(async () => {});
  // jest config có resetMocks: cài lại implementation mỗi test
  (AudioManager.play as jest.Mock).mockImplementation((ref: string) => {
    mockPlayed.push(ref);
    if (mockHold && mockHold.ref === ref) {
      return new Promise<void>((r) => {
        mockHold!.release = r;
      });
    }
    return Promise.resolve();
  });
  clearRegistry();
  registerGame(defineLegacyGame({
    type: 'tap-to-hear',
    paramsSchema: z.object({}),
    itemRules: { min: 1, max: 6, kinds: ['word'] },
    Component: Fake,
  }));
});

describe('GameHost: chạm đúng ngay sau chạm sai', () => {
  it('vẫn được xử lý: hiện ✓, chuông ting, và chuỗi phản hồi sai cũ dừng lại', async () => {
    await mount();
    mockHold = { ref: 'en/wrongie', release: () => {} }; // giữ lời đọc của món bị chạm sai
    await fireEvent.press(screen.getByTestId('wrong'));
    await waitFor(() => expect(screen.getByTestId('feedback-wrong')).toBeTruthy());
    expect(mockPlayed).toEqual(expect.arrayContaining(['sfx/boing', 'en/wrongie']));

    await fireEvent.press(screen.getByTestId('right')); // đang busy do phản hồi sai
    await waitFor(() => expect(screen.getByTestId('feedback-correct')).toBeTruthy());
    expect(screen.queryByTestId('feedback-wrong')).toBeNull();
    await waitFor(() => expect(hasTing()).toBe(true));
    expect(hasPraise()).toBe(false);

    mockPlayed.length = 0;
    mockHold!.release(); // lời đọc sai kết thúc muộn
    await wrongDone;
    await new Promise((r) => setTimeout(r, 400));
    // chuỗi cũ không phát tiếp lời nhắc / gentle-wrong
    expect(mockPlayed).toEqual([]);
    await waitFor(() => expect(screen.queryByTestId('feedback-correct')).toBeNull(), { timeout: 3000 });
  });

  it('chạm SAI khi đang bận vẫn bị khoá', async () => {
    await mount();
    mockHold = { ref: 'en/wrongie', release: () => {} };
    await fireEvent.press(screen.getByTestId('wrong'));
    await waitFor(() => expect(screen.getByTestId('feedback-wrong')).toBeTruthy());
    mockPlayed.length = 0;
    await fireEvent.press(screen.getByTestId('wrong'));
    expect(mockPlayed).toEqual([]);
    mockHold!.release();
    await waitFor(() => expect(screen.queryByTestId('feedback-wrong')).toBeNull(), { timeout: 3000 });
  });
});

describe('GameHost: vị trí dấu ✓/✗ theo điểm chạm', () => {
  it('onTouchMove cập nhật vị trí: dấu hiện ở chỗ thả, không phải chỗ bắt đầu', async () => {
    await mount();
    await touch('touchStart', 100, 120);
    await touch('touchMove', 400, 260);
    await fireEvent.press(screen.getByTestId('right'));
    await waitFor(() => expect(screen.getByTestId('feedback-correct')).toBeTruthy());
    expect(markPos('feedback-correct')).toEqual({ x: 400, y: 260 });
    await waitFor(() => expect(screen.queryByTestId('feedback-correct')).toBeNull(), { timeout: 3000 });
  });

  it('không có chạm trong 2s: dấu ở giữa màn hình', async () => {
    await mount();
    await fireEvent(screen.getByTestId('game-host'), 'layout', { nativeEvent: { layout: { width: 800, height: 400 } } });
    const now = Date.now();
    const spy = jest.spyOn(Date, 'now').mockReturnValue(now);
    await touch('touchStart', 100, 120);
    spy.mockReturnValue(now + 2500);
    await fireEvent.press(screen.getByTestId('right'));
    spy.mockRestore();
    await waitFor(() => expect(screen.getByTestId('feedback-correct')).toBeTruthy());
    expect(markPos('feedback-correct')).toEqual({ x: 400, y: 200 });
    await waitFor(() => expect(screen.queryByTestId('feedback-correct')).toBeNull(), { timeout: 3000 });
  });
});
