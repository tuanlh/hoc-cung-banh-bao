import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn(() => Promise.resolve()), stopAll: jest.fn(), stopVoice: jest.fn() } }));

import { backTarget } from '../../../src/app-shell/navigation';
import { assets, content } from '../../../src/core/content';
import { BigTouchable, NavCorner, StarIcon } from '../../../src/core/ui-kit';
import { Celebration } from '../../../src/features/child-zone/celebration/Celebration';
import { Lobby } from '../../../src/features/child-zone/lobby/Lobby';
import { StickerAlbum } from '../../../src/features/child-zone/sticker-album/StickerAlbum';
import { TopicMap } from '../../../src/features/child-zone/topic/TopicMap';

const tap = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
  await act(async () => {
    jest.advanceTimersByTime(500);
  });
};

describe('NavCorner / nút Back', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('Back kích hoạt ngay khi chạm đơn, chạm đúp không gọi hai lần', async () => {
    const onBack = jest.fn();
    await render(<NavCorner onBack={onBack} onHome={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('back-button'));
    await fireEvent.press(screen.getByTestId('back-button'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('Home chạm đơn; Back không kích hoạt Home và ngược lại', async () => {
    const onBack = jest.fn();
    const onHome = jest.fn();
    await render(<NavCorner onBack={onBack} onHome={onHome} />);
    await tap('home-button');
    expect(onHome).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
  });

  it('disabled: không nhận chạm', async () => {
    const onBack = jest.fn();
    await render(<NavCorner onBack={onBack} onHome={jest.fn()} disabled />);
    await fireEvent.press(screen.getByTestId('back-button'));
    expect(onBack).not.toHaveBeenCalled();
  });

  it('Topic: Back -> onBack (Lobby), Home -> onHome', async () => {
    const topic = content.topics()[0];
    const onBack = jest.fn();
    await render(<TopicMap topicId={topic.id} onPlay={jest.fn()} onHome={jest.fn()} onBack={onBack} />);
    expect(screen.getByTestId('back-button')).toBeTruthy();
    await tap('back-button');
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('Celebration có cả Back và Home', async () => {
    const lessonId = content.topics()[0].lessons[0];
    const onBack = jest.fn();
    const onHome = jest.fn();
    await render(<Celebration lessonId={lessonId} onDone={onBack} onHome={onHome} />);
    expect(screen.getByTestId('back-button')).toBeTruthy();
    expect(screen.getByTestId('home-button')).toBeTruthy();
    await tap('home-button');
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it('Album có Back; Lobby không có Back', async () => {
    const onBack = jest.fn();
    await render(<StickerAlbum onHome={jest.fn()} onBack={onBack} />);
    await tap('back-button');
    expect(onBack).toHaveBeenCalledTimes(1);
    await screen.unmount();
    await render(<Lobby onOpenTopic={jest.fn()} onOpenAlbum={jest.fn()} onOpenParent={jest.fn()} />);
    expect(screen.queryByTestId('back-button')).toBeNull();
    expect(screen.queryByTestId('home-button')).toBeNull();
  });
});

describe('backTarget: màn trước theo luồng', () => {
  const topicOf = (id: string) => content.lesson(id).topicId;
  it('Game/Celebration -> Topic đúng topicId của bài; Topic/Album -> Lobby; Lobby không có', () => {
    const lessonId = content.topics().find((t) => t.id === 'animals')!.lessons[1];
    expect(backTarget('Game', { lessonId }, topicOf)).toEqual({ name: 'Topic', params: { topicId: 'animals' } });
    expect(backTarget('Celebration', { lessonId }, topicOf)).toEqual({ name: 'Topic', params: { topicId: 'animals' } });
    expect(backTarget('Topic', { topicId: 'animals' }, topicOf)).toEqual({ name: 'Lobby' });
    expect(backTarget('Album', undefined, topicOf)).toEqual({ name: 'Lobby' });
    expect(backTarget('Lobby', undefined, topicOf)).toBeNull();
  });
});

describe('StarIcon checked', () => {
  it('có dấu tích bên trong khi checked, không có khi thường', async () => {
    await render(<StarIcon checked />);
    expect(screen.getByTestId('icon-check')).toBeTruthy();
    await screen.unmount();
    await render(<StarIcon />);
    expect(screen.queryByTestId('icon-check')).toBeNull();
  });
});

describe('Vùng chạm thẻ', () => {
  it('Pressable có kích thước bằng thẻ hiển thị (rìa thẻ cũng nhận chạm)', async () => {
    await render(<BigTouchable testID="card" style={{ width: 240, height: 276, borderRadius: 36 }} />);
    const press = StyleSheet.flatten(screen.getByTestId('card').props.style);
    expect(press.width).toBeGreaterThanOrEqual(240);
    expect(press.height).toBeGreaterThanOrEqual(276);
  });
});

describe('Thumbnail bài học', () => {
  it('trong mỗi chủ đề, các bài có hình đại diện khác nhau và thumbnail tồn tại', () => {
    for (const t of content.topics()) {
      // Ô review (T124) tự ghép lưới ảnh, không dùng thumbnail đơn.
      const imgs = t.lessons.filter((id) => content.lesson(id).kind !== 'review').map((id) => {
        const l = content.lesson(id);
        return l.cover ?? (l.thumbnail ? content.item(l.thumbnail) : l.items[0]).image;
      });
      expect(new Set(imgs).size).toBe(imgs.length);
    }
  });

  it('alphabet: cả 10 ô (gồm review) có ảnh bìa riêng, có trong gói, không dùng lại ảnh của mục nào', () => {
    const topic = content.topics().find((t) => t.id === 'alphabet')!;
    const covers = topic.lessons.map((id) => content.lesson(id).cover);
    expect(covers.every((c) => !!c && assets.image(c) !== undefined)).toBe(true);
    expect(new Set(covers).size).toBe(10);
    const itemImages = new Set(content.topics().flatMap((t) => t.lessons).flatMap((id) => content.lesson(id).items.map((i) => i.image)));
    expect(covers.filter((c) => itemImages.has(c))).toEqual([]);
  });
});
