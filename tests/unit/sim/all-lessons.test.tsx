// Giả lập chơi HẾT mọi game của MỌI bài học thật (nội dung đã build, component game thật, GameHost thật) — thay cho việc
// chơi từng bài trên emulator. Bắt: bài không chơi hết được, thiếu ảnh/âm thanh, lời giới thiệu/nhắc thừa, tự làm hộ.
import React from 'react';
import { PanResponder } from 'react-native';
import { render } from '@testing-library/react-native';
import { act1, layoutAll, tick } from './robot';

const mockVoice: string[] = [];
const mockAll: string[] = [];
jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    play: jest.fn((ref: string, o?: { channel?: string }) => {
      mockAll.push(ref);
      if ((o?.channel ?? 'voice') === 'voice') mockVoice.push(ref);
      return new Promise<void>((r) => setTimeout(r, 300));
    }),
    preload: jest.fn(() => Promise.resolve()), unload: jest.fn(), stopAll: jest.fn(), stopMusic: jest.fn(), stopVoice: jest.fn(),
    suspendMusic: jest.fn(), resumeMusic: jest.fn(),
  },
}));
const mockVideoEnd: (() => void)[] = [];
jest.mock('expo-video', () => {
  const R = require('react');
  const { View } = require('react-native');
  const player = {
    play: jest.fn(), pause: jest.fn(),
    addListener: (_: string, cb: () => void) => {
      mockVideoEnd.push(cb);
      return { remove: jest.fn() };
    },
  };
  return { useVideoPlayer: () => player, VideoView: () => R.createElement(View, { testID: 'video-view' }) };
});

import { assets, content } from '../../../src/core/content';
import { itemPromptRefs } from '../../../src/core/content/itemPromptRefs';
import { itemPartRef } from '../../../src/core/content/itemPrompt';
import { GameHost } from '../../../src/games/engine';
import { setSeed } from '../../../src/core/random';
import { useProgress } from '../../../src/core/progress';
import '../../../src/games';

const realCreate = PanResponder.create;
beforeAll(() => {
  jest.spyOn(PanResponder, 'create').mockImplementation((config) => {
    const made = realCreate(config);
    return { ...made, panHandlers: { ...made.panHandlers, __pan: config } as never };
  });
});
beforeEach(() => {
  jest.useFakeTimers();
  mockVoice.length = 0;
  mockAll.length = 0;
  mockVideoEnd.length = 0;
  useProgress.getState().reset();
  setSeed(7);
});
afterEach(() => jest.useRealTimers());

// Mỗi ca tua nhiều phút đồng hồ giả; khi chạy song song với tsc/lint máy bận nên cần trần rộng hơn 5s mặc định.
jest.setTimeout(30_000);
const MAX_STEPS = 300;
/** Mảnh clip của câu có {item} được phép thiếu (phần rỗng không sinh clip); mọi ref khác phải có file. */
const optionalParts = new Set(itemPromptRefs.flatMap((r) => [itemPartRef(r, 'a'), itemPartRef(r, 'b')]));

const cases = content.orderedLessonIds().flatMap((id) => content.lesson(id).games.map((g, n) => [id, n, g.gameType] as const));

test('có đủ bài để giả lập', () => {
  expect(cases.length).toBeGreaterThanOrEqual(90);
});

const mount = async (lessonId: string, n: number, size?: { width: number; height: number }) => {
  const lesson = content.lesson(lessonId);
  const onComplete = jest.fn();
  await render(<GameHost lesson={lesson} step={lesson.games[n]} onComplete={onComplete} onExit={jest.fn()} />);
  const laid = new WeakSet<object>();
  await tick(10);
  await layoutAll(laid, size);
  return { step: lesson.games[n], onComplete, laid };
};

test.each(cases)('%s game %i (%s): vào không giới thiệu, chạm sai không thua, chơi được tới hết', async (lessonId, n, gameType) => {
  const { step, onComplete, laid } = await mount(lessonId, n);
  expect(mockVoice.filter((r) => /intro|tutorial|demo/.test(r))).toEqual([]);

  let wrongTried = false;
  let actions = 0;
  for (let i = 0; i < MAX_STEPS && onComplete.mock.calls.length === 0; i++) {
    await tick(700);
    await layoutAll(laid);
    if (gameType === 'video') {
      mockVideoEnd.at(-1)?.();
      actions++;
      continue;
    }
    if (!wrongTried && (await act1('wrong'))) {
      wrongTried = true;
      await tick(8000);
      expect(onComplete).not.toHaveBeenCalled();
      continue;
    }
    if (await act1()) actions++;
  }
  expect({ lessonId, gameType, completed: onComplete.mock.calls.length, acted: actions > 0 }).toEqual({ lessonId, gameType, completed: 1, acted: true });

  const missing = [...new Set(mockAll)].filter((r) => !optionalParts.has(r) && assets.audio(r) === undefined);
  expect(missing).toEqual([]);
  expect(step.items.map((it) => it.image).filter((r): r is string => !!r && assets.image(r) === undefined)).toEqual([]);
});

/** Một bài đại diện cho mỗi loại game (trừ video: không có gợi ý). */
const oneOfEach = [...new Map(cases.filter((c) => c[2] !== 'video').map((c) => [c[2], c])).values()];

test.each(oneOfEach)('%s game %i (%s): để yên 3 phút nhắc tối đa một lần, app không tự làm hộ', async (lessonId, n) => {
  const { onComplete, laid } = await mount(lessonId, n);
  await tick(4000); // câu đầu của lượt đọc xong
  await layoutAll(laid);
  const voices = mockVoice.length;
  const tings = mockAll.filter((r) => r === 'sfx/ting').length;
  await tick(3 * 60_000);
  expect(mockVoice.length - voices).toBeLessThanOrEqual(1);
  expect(mockAll.filter((r) => r === 'sfx/ting').length).toBe(tings);
  expect(onComplete).not.toHaveBeenCalled();
});

/** Sân chơi trên các cỡ màn khác (khung nội dung sau khi trừ lề): thấp-bè và cao nhất (dọc / 4:3). */
const OTHER_STAGES = [{ width: 816, height: 316 }, { width: 752, height: 511 }];

describe.each(OTHER_STAGES)('sân $widthx$height', (size) => {
  test.each(oneOfEach)('%s game %i (%s): chơi được tới hết', async (lessonId, n, gameType) => {
    const { onComplete, laid } = await mount(lessonId, n, size);
    let actions = 0;
    for (let i = 0; i < MAX_STEPS && onComplete.mock.calls.length === 0; i++) {
      await tick(700);
      await layoutAll(laid, size);
      if (await act1()) actions++;
    }
    expect({ gameType, completed: onComplete.mock.calls.length, acted: actions > 0 }).toEqual({ gameType, completed: 1, acted: true });
  });
});

test.each(oneOfEach)('%s game %i (%s): xoay máy giữa lượt vẫn chơi tiếp được tới hết', async (lessonId, n, gameType) => {
  let size = OTHER_STAGES[1];
  const mounted = await mount(lessonId, n, size);
  let laid = mounted.laid;
  let actions = 0;
  for (let i = 0; i < MAX_STEPS && mounted.onComplete.mock.calls.length === 0; i++) {
    await tick(700);
    await layoutAll(laid, size);
    if (await act1()) {
      actions++;
      // Sau thao tác đầu: sân đổi từ dọc sang ngang thấp (mọi onLayout bắn lại với cỡ mới).
      if (actions === 1) {
        await tick(300);
        size = OTHER_STAGES[0];
        laid = new WeakSet<object>();
        await layoutAll(laid, size);
      }
    }
  }
  expect({ gameType, completed: mounted.onComplete.mock.calls.length, acted: actions > 0 }).toEqual({ gameType, completed: 1, acted: true });
});
