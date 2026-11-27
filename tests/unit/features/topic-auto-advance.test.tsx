// Tự lật sang trang kế khi bé vừa học xong bài cuối cùng còn thiếu của một trang (yêu cầu người dùng 2026-11-26).
import React, { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

const mockPlay = jest.fn();
jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    play: (ref: unknown) => {
      mockPlay(ref);
      return Promise.resolve();
    },
    stopVoice: jest.fn(),
    stopAll: jest.fn(),
  },
}));
let mockSession = 'running';
const mockSessionSubs = new Set<(s: string) => void>();
jest.mock('../../../src/core/session-timer', () => {
  const React = require('react');
  return {
    useSession: () => ({ state: mockSession, remainingMs: 600_000 }),
    useSessionState: () => {
      const [s, set] = React.useState(mockSession);
      React.useEffect(() => {
        mockSessionSubs.add(set);
        return () => void mockSessionSubs.delete(set);
      }, []);
      return s;
    },
  };
});

import { content } from '../../../src/core/content';
import { useProgress } from '../../../src/core/progress';
import { ScreenTransition } from '../../../src/core/ui-kit';
import { peekAutoAdvance, recallTopicPage, rememberTopicPage, resetTopicPage } from '../../../src/features/child-zone/topic/pageMemory';
import { TopicMap, buildMapItems, isPageDone } from '../../../src/features/child-zone/topic/TopicMap';
import { AUTO_ADVANCE_DELAY_MS, AUTO_SLIDE_MS } from '../../../src/features/child-zone/topic/useAutoAdvance';

const TOPIC = 'animals';
const topic = content.topics().find((t) => t.id === TOPIC)!;
const ids = buildMapItems(topic.lessons.map((id) => content.lesson(id))).map((l) => l.id);

const finish = (...lessonIds: string[]) =>
  act(async () => {
    for (const id of lessonIds) for (const g of [0, 1, 2] as const) useProgress.getState().completeGame(id, g);
  });
/** Chạy đồng hồ theo từng bước nhỏ: effect đặt trong lúc chờ phải được chạy ngay, như trên máy thật. */
const tick = async (ms: number) => {
  for (let left = ms; left > 0; left -= 50) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(Math.min(50, left));
    });
  }
};
const page = () => recallTopicPage(TOPIC) ?? 0;
const map = (onPlay: (id: string) => void = jest.fn()) => <TopicMap topicId={TOPIC} onPlay={onPlay} onHome={jest.fn()} suggestedLesson="none" />;

/** Bé đang ở trang đầu, mở bài `open`; học xong `done`; quay lại bản đồ. */
async function playAndReturn(open: string, done: string[], { strict = false, before = [] as string[] } = {}) {
  if (before.length) await finish(...before);
  const first = await render(map());
  await fireEvent.press(screen.getByTestId(`lesson-${open}`));
  await first.unmount();
  if (done.length) await finish(...done);
  mockPlay.mockClear();
  return render(strict ? <StrictMode>{map()}</StrictMode> : map());
}

beforeEach(() => {
  jest.useFakeTimers();
  mockSession = 'running';
  resetTopicPage();
  useProgress.getState().reset();
});
afterEach(() => jest.useRealTimers());

describe('isPageDone', () => {
  it('mọi bài trên trang đủ 3 sao; ô gọi cô không tính; trang chỉ có ô gọi cô thì không', () => {
    const items = [content.lesson(ids[0]), content.lesson(ids[1]), { kind: 'call' as const, id: 'c' }, { kind: 'call' as const, id: 'd' }];
    const full = { [ids[0]]: { bestStars: 3 }, [ids[1]]: { bestStars: 3 } };
    expect(isPageDone(items, 0, full)).toBe(true);
    expect(isPageDone(items, 0, { ...full, [ids[1]]: { bestStars: 2 } })).toBe(false);
    expect(isPageDone(items, 1, full)).toBe(false);
  });
});

describe('tự lật trang', () => {
  it.each([false, true])('xong bài cuối của trang: thấy trang vừa xong, rồi tự lật đúng MỘT trang (StrictMode=%s)', async (strict) => {
    await playAndReturn(ids[2], [ids[2]], { strict, before: [ids[0], ids[1]] });
    expect(page()).toBe(0);
    await tick(AUTO_ADVANCE_DELAY_MS - 100);
    expect(page()).toBe(0);
    await tick(150);
    expect(page()).toBe(1);
    expect(screen.getByTestId(`lesson-${ids[3]}`)).toBeTruthy();
    await tick(10_000);
    expect(page()).toBe(1);
    expect(peekAutoAdvance(TOPIC)).toBeUndefined();
  });

  it('đang trượt thì thẻ gợi ý ở mép ẩn đi (không chồng lên thẻ thật)', async () => {
    const peek = () => StyleSheet.flatten(screen.getByTestId('page-peek-left', { includeHiddenElements: true }).props.style).opacity;
    await playAndReturn(ids[2], [ids[2]], { before: [ids[0], ids[1]] });
    for (let i = 0; i < 80 && page() === 0; i++) await tick(50);
    expect(peek()).toBe(0);
  });

  it('lần quay về để lật không đọc lại lời giới thiệu chủ đề', async () => {
    await playAndReturn(ids[2], [ids[2]], { before: [ids[0], ids[1]] });
    await tick(5000);
    expect(mockPlay.mock.calls.map((c) => c[0])).not.toContain(topic.introVoice);
  });

  it('trong lúc trang đang trượt, chạm vào thẻ không mở bài; dừng hẳn thì mở được', async () => {
    const onPlay = jest.fn();
    await finish(ids[0], ids[1]);
    const first = await render(map());
    await fireEvent.press(screen.getByTestId(`lesson-${ids[2]}`));
    await first.unmount();
    await finish(ids[2]);
    await render(map(onPlay));
    await tick(AUTO_ADVANCE_DELAY_MS + 100);
    await fireEvent.press(screen.getAllByTestId(`lesson-${ids[3]}`)[0]);
    expect(onPlay).not.toHaveBeenCalled();
    await tick(AUTO_SLIDE_MS + 300);
    await fireEvent.press(screen.getByTestId(`lesson-${ids[3]}`));
    expect(onPlay).toHaveBeenCalledWith(ids[3]);
  });

  it('bé mở bài khác trong lúc chờ: không lật, bài vẫn mở', async () => {
    const onPlay = jest.fn();
    await finish(ids[0], ids[1]);
    const first = await render(map());
    await fireEvent.press(screen.getByTestId(`lesson-${ids[2]}`));
    await first.unmount();
    await finish(ids[2]);
    await render(map(onPlay));
    await tick(500);
    await fireEvent.press(screen.getByTestId(`lesson-${ids[0]}`));
    expect(onPlay).toHaveBeenCalledWith(ids[0]);
    await tick(10_000);
    expect(page()).toBe(0);
  });

  it('sao chỉ mang phép phóng trong lúc nhún; ngón bé đặt xuống giữa chừng thì bỏ hẳn và không lật', async () => {
    const scaled = () =>
      screen.getAllByTestId('lesson-stars-row', { includeHiddenElements: true }).filter((n) => StyleSheet.flatten(n.props.style).transform !== undefined).length;
    await playAndReturn(ids[2], [ids[2]], { before: [ids[0], ids[1]] });
    await tick(600);
    expect(scaled()).toBeGreaterThan(0);
    await fireEvent(screen.getByTestId('topic-map'), 'touchStart');
    expect(scaled()).toBe(0);
    await tick(10_000);
    expect(page()).toBe(0);
    expect(scaled()).toBe(0);
  });

  it('khoá giờ chơi giữa nhịp sao thì bỏ phép phóng; mở khoá thì nhún lại rồi mới lật', async () => {
    const scaled = () =>
      screen.getAllByTestId('lesson-stars-row', { includeHiddenElements: true }).filter((n) => StyleSheet.flatten(n.props.style).transform !== undefined).length;
    await playAndReturn(ids[2], [ids[2]], { before: [ids[0], ids[1]] });
    await tick(600);
    await act(async () => mockSessionSubs.forEach((f) => f('locked')));
    expect(scaled()).toBe(0);
    await act(async () => mockSessionSubs.forEach((f) => f('running')));
    expect(scaled()).toBeGreaterThan(0);
    await tick(AUTO_ADVANCE_DELAY_MS + 100);
    expect(page()).toBe(1);
  });

  it('trang chưa xong hết thì ở nguyên', async () => {
    await playAndReturn(ids[2], [ids[2]], { before: [ids[0]] });
    await tick(10_000);
    expect(page()).toBe(0);
  });

  it('trang đã xong từ trước (bé chơi lại) thì ở nguyên', async () => {
    await playAndReturn(ids[1], [], { before: [ids[0], ids[1], ids[2]] });
    await tick(10_000);
    expect(page()).toBe(0);
  });

  it('thoát giữa chừng (không thêm sao) thì ở nguyên', async () => {
    await playAndReturn(ids[2], [], { before: [ids[0], ids[1]] });
    await tick(10_000);
    expect(page()).toBe(0);
  });

  it('trang cuối xong: không có trang kế, ở nguyên', async () => {
    await finish(ids[3]);
    rememberTopicPage(TOPIC, 1);
    await playAndReturn(ids[4], [ids[4]]);
    await tick(10_000);
    expect(page()).toBe(1);
  });

  it('chỉ vào bản đồ (không vừa học xong bài nào) thì không tự lật, dù trang đã xong', async () => {
    await finish(ids[0], ids[1], ids[2]);
    rememberTopicPage(TOPIC, 0);
    await render(map());
    await tick(10_000);
    expect(page()).toBe(0);
  });

  it('vào lại chủ đề từ Lobby (reset) thì bỏ lượt lật đang chờ', async () => {
    await finish(ids[0], ids[1]);
    const first = await render(map());
    await fireEvent.press(screen.getByTestId(`lesson-${ids[2]}`));
    await first.unmount();
    await finish(ids[2]);
    resetTopicPage(TOPIC);
    await render(<TopicMap topicId={TOPIC} onPlay={jest.fn()} onHome={jest.fn()} suggestedLesson={ids[0]} />);
    await tick(10_000);
    expect(page()).toBe(0);
  });

  it('đang khoá giờ chơi thì chờ; mở khoá rồi mới lật', async () => {
    mockSession = 'locked';
    await playAndReturn(ids[2], [ids[2]], { before: [ids[0], ids[1]] });
    await tick(10_000);
    expect(page()).toBe(0);
    await act(async () => mockSessionSubs.forEach((f) => f('running')));
    await tick(AUTO_ADVANCE_DELAY_MS + 100);
    expect(page()).toBe(1);
  });

  it('chỉ bắt đầu đếm sau khi màn đã trượt vào xong', async () => {
    await finish(ids[0], ids[1]);
    const first = await render(map());
    await fireEvent.press(screen.getByTestId(`lesson-${ids[2]}`));
    await first.unmount();
    await finish(ids[2]);
    await render(<ScreenTransition>{map()}</ScreenTransition>);
    // Màn chưa có layout: chờ 800ms dự phòng + 450ms trượt vào, nên ở mốc DELAY vẫn còn trang đầu.
    await tick(AUTO_ADVANCE_DELAY_MS + 100);
    expect(page()).toBe(0);
    await tick(1500);
    expect(page()).toBe(1);
  });
});
