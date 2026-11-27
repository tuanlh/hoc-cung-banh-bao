import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';

jest.mock('../../../src/core/content', () => ({
  content: {
    orderedLessonIds: () => ['l1', 'l2'],
    lesson: (id: string) => ({ id, reward: `s-${id}`, estimatedMinutes: 2 }),
    item: (id: string) => {
      const map: Record<string, { id: string; en: string; vi: string }> = {
        dog: { id: 'dog', en: 'dog', vi: 'con chó' },
        apple: { id: 'apple', en: 'apple', vi: 'quả táo' },
        cat: { id: 'cat', en: 'cat', vi: 'con mèo' },
      };
      return map[id];
    },
  },
}));

import { useProgress } from '../../../src/core/progress';
import { ParentProgress, summarize, summarizeMastery } from '../../../src/features/parent-zone/progress';

beforeEach(() => {
  useProgress.getState().reset();
});

describe('summarize & summarizeMastery', () => {
  it('summarize tính đúng bài xong, lượt chơi, sticker, phút hôm nay', () => {
    const out = summarize(
      { l1: { completedCount: 2 }, l2: { completedCount: 0 } },
      ['s1'],
      { '2026-11-26': 4 },
      2,
      '2026-11-26',
    );
    expect(out).toEqual({ done: 1, totalLessons: 2, plays: 2, stickers: 1, todayMinutes: 4 });
  });

  it('summarizeMastery đếm đúng số từ vững và xếp từ cần ôn theo độ ưu tiên', () => {
    const nowMs = Date.parse('2026-11-26T12:00:00.000Z');
    const summary = summarizeMastery(
      {
        cat: { exposures: 2, firstTryCorrect: 2, wrongCount: 0, streak: 2, lastSeenAt: '2026-11-26T10:00:00Z' },
        dog: { exposures: 2, firstTryCorrect: 1, wrongCount: 1, streak: 0, lastSeenAt: '2026-11-26T10:00:00Z' },
        apple: { exposures: 4, firstTryCorrect: 1, wrongCount: 3, streak: 0, lastSeenAt: '2026-11-26T10:00:00Z' },
        bird: { exposures: 1, firstTryCorrect: 1, wrongCount: 0, streak: 1, lastSeenAt: '2026-11-26T10:00:00Z' },
      },
      (id) => ({ id, en: id, vi: `vi-${id}` }),
      nowMs,
    );
    expect(summary.practicedCount).toBe(4);
    expect(summary.masteredCount).toBe(1);
    expect(summary.learningCount).toBe(1);
    expect(summary.reviewItems.map((r) => r.id)).toEqual(['apple', 'dog']);
  });
});

describe('ParentProgress UI', () => {
  it('hiển thị trạng thái chưa luyện khi chưa có itemMastery', async () => {
    await render(<ParentProgress />);
    expect(screen.getByTestId('mastery-summary')).toBeTruthy();
    expect(screen.getByTestId('mastery-empty')).toBeTruthy();
    expect(screen.getByText('Từ vựng đã vững: 0/0 từ đã luyện')).toBeTruthy();
  });

  it('hiển thị số từ đã vững và chips "Từ bé cần ôn thêm"; bấm Xoá tiến độ sẽ xoá cả mastery', async () => {
    const st = useProgress.getState();
    st.recordItemOutcome('cat', true);
    st.recordItemOutcome('cat', true);
    st.recordItemOutcome('dog', false);
    st.recordItemOutcome('apple', false);

    await render(<ParentProgress />);
    expect(screen.getByText('Từ vựng đã vững: 1/3 từ đã luyện')).toBeTruthy();
    expect(screen.getByTestId('review-chips')).toBeTruthy();
    expect(screen.getByTestId('review-chip-dog')).toBeTruthy();
    expect(screen.getByTestId('review-chip-apple')).toBeTruthy();
    expect(screen.queryByTestId('review-chip-cat')).toBeNull();
    expect(screen.getByText('dog')).toBeTruthy();
    expect(screen.getByText(' (con chó)')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('reset-progress'));
    await fireEvent.press(screen.getByTestId('confirm-reset'));
    expect(screen.getByTestId('mastery-empty')).toBeTruthy();
    expect(useProgress.getState().itemMastery).toEqual({});
  });

  it('hiển thị lời khen nhẹ khi mọi từ đã luyện đều ổn', async () => {
    const st = useProgress.getState();
    st.recordItemOutcome('cat', true);
    st.recordItemOutcome('cat', true);
    await render(<ParentProgress />);
    expect(screen.getByTestId('mastery-all-good')).toBeTruthy();
  });
});
