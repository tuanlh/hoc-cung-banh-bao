import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn(() => Promise.resolve()), stopVoice: jest.fn(), stopAll: jest.fn() } }));

import { assets, content } from '../../../src/core/content';
import { useProgress } from '../../../src/core/progress';
import { pageCount, pageItems } from '../../../src/core/ui-kit';
import { rememberTopicPage, resetTopicPage } from '../../../src/features/child-zone/topic/pageMemory';
import { REVIEW_SCALE, TopicMap, buildMapItems } from '../../../src/features/child-zone/topic/TopicMap';

const lessonsOf = (topicId: string) => content.topics().find((t) => t.id === topicId)!.lessons.map((id) => content.lesson(id));

const fake = (id: string, kind: 'review' | 'normal') => ({ id, kind }) as unknown as ReturnType<typeof content.lesson>;

describe('bản đồ bài: ô review xếp chung như thẻ khác (quyết định 2026-11-20)', () => {
  it.each(['hello', 'animals', 'fruits-food', 'things-toys', 'numbers', 'alphabet'])('%s: review đứng cuối, không đệm null', (topicId) => {
    const lessons = lessonsOf(topicId);
    const items = buildMapItems(lessons);
    expect(items).toHaveLength(lessons.length); // không đệm
    expect(items.every((l) => l !== null)).toBe(true);
    expect(items[items.length - 1].kind).toBe('review');
    expect(items.filter((l) => l.kind === 'review')).toHaveLength(1);
  });

  it('4 bài + 1 review = 5 ô (trang 1: 3, trang 2: bài 4 + review); 3 + 1 = 4 ô; không review như cũ', () => {
    const four = buildMapItems([fake('a', 'normal'), fake('b', 'normal'), fake('c', 'normal'), fake('d', 'normal'), fake('r', 'review')]);
    expect(four.map((l) => l.id)).toEqual(['a', 'b', 'c', 'd', 'r']);
    expect(pageItems(four, 1).map((l) => l.id)).toEqual(['d', 'r']);
    const three = buildMapItems([fake('a', 'normal'), fake('b', 'normal'), fake('c', 'normal'), fake('r', 'review')]);
    expect(three).toHaveLength(4);
    expect(pageItems(three, 1).map((l) => l.id)).toEqual(['r']);
    const none = buildMapItems([fake('a', 'normal'), fake('b', 'normal'), fake('c', 'normal'), fake('d', 'normal')]);
    expect(none.map((l) => l.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('review khai báo giữa danh sách vẫn được dời xuống sau bài thường; nhiều review nối theo thứ tự', () => {
    const items = buildMapItems([fake('r1', 'review'), fake('a', 'normal'), fake('r2', 'review'), fake('b', 'normal')]);
    expect(items.map((l) => l.id)).toEqual(['a', 'b', 'r1', 'r2']);
  });

  it('animals = 5 ô = 2 trang; fruits-food = 4 ô = 2 trang; ô review cùng cỡ ô thường', () => {
    expect(buildMapItems(lessonsOf('animals'))).toHaveLength(5);
    expect(pageCount(5)).toBe(2);
    expect(buildMapItems(lessonsOf('fruits-food'))).toHaveLength(4);
    expect(REVIEW_SCALE).toBe(1);
  });

  it('bài hiện sao 0–3 theo bestStars; ≤ 4 vùng chạm/trang', async () => {
    useProgress.getState().reset();
    useProgress.getState().completeGame('animals-pets', 0);
    useProgress.getState().completeGame('animals-pets', 1);
    await render(<TopicMap topicId="animals" onPlay={jest.fn()} onHome={jest.fn()} suggestedLesson="animals-pets" />);
    expect(screen.getAllByTestId(/^lesson-animals-[a-z]+$/).length).toBeLessThanOrEqual(4);
    expect(screen.getAllByTestId('lesson-stars-row').length).toBeGreaterThan(0);
  });

  it.each(['hello', 'animals', 'fruits-food', 'things-toys', 'numbers', 'alphabet'])(
    '%s: thẻ gọi cô ở trang cuối mở sẵn dù chưa học bài nào, chạm là gọi',
    async (topicId) => {
      useProgress.getState().reset();
      resetTopicPage();
      const n = buildMapItems(lessonsOf(topicId)).length + 1; // + thẻ gọi
      rememberTopicPage(topicId, pageCount(n) - 1);
      const onCall = jest.fn();
      await render(<TopicMap topicId={topicId} onPlay={jest.fn()} onCall={onCall} onHome={jest.fn()} suggestedLesson={`${topicId}-review`} />);
      expect(screen.getByTestId('call-card')).toBeTruthy();
      expect(screen.getByTestId('call-tile')).toBeTruthy();
      expect(screen.queryByTestId('call-tile-lock')).toBeNull();
      expect(screen.queryByTestId('call-slot')).toBeNull();
      await fireEvent.press(screen.getByTestId('call-tile'));
      expect(onCall).toHaveBeenCalledWith(topicId);
    },
  );

  it('alphabet: ô bài và ô review hiện ảnh bìa riêng; chủ đề khác giữ lưới ảnh ở ô review', async () => {
    useProgress.getState().reset();
    resetTopicPage();
    const first = await render(<TopicMap topicId="alphabet" onPlay={jest.fn()} onHome={jest.fn()} suggestedLesson="alphabet-1" />);
    expect(screen.getByTestId('lesson-image-alphabet-1').props.source).toBe(assets.image('alphabet/cover-1'));
    await first.unmount();
    resetTopicPage();
    const second = await render(<TopicMap topicId="alphabet" onPlay={jest.fn()} onHome={jest.fn()} suggestedLesson="alphabet-review" />);
    expect(screen.getByTestId('review-cover').props.source).toBe(assets.image('alphabet/cover-review'));
    await second.unmount();
    resetTopicPage();
    await render(<TopicMap topicId="fruits-food" onPlay={jest.fn()} onHome={jest.fn()} suggestedLesson="fruits-food-review" />);
    expect(screen.queryByTestId('review-cover')).toBeNull();
  });

  it('mở thẳng trang chứa review: ô review có mặt', async () => {
    useProgress.getState().reset();
    await render(<TopicMap topicId="fruits-food" onPlay={jest.fn()} onHome={jest.fn()} suggestedLesson="fruits-food-review" />);
    expect(screen.getByTestId('lesson-fruits-food-review')).toBeTruthy();
    expect(screen.getByTestId('review-face')).toBeTruthy();
  });
});
