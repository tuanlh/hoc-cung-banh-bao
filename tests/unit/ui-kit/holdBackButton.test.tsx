import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn(() => Promise.resolve()), stopAll: jest.fn(), stopVoice: jest.fn() } }));

import { backTarget } from '../../../src/app-shell/navigation';
import { content } from '../../../src/core/content';
import { NavCorner } from '../../../src/core/ui-kit';
import { Lobby } from '../../../src/features/child-zone/lobby/Lobby';
import { StickerAlbum } from '../../../src/features/child-zone/sticker-album/StickerAlbum';
import { TopicMap } from '../../../src/features/child-zone/topic/TopicMap';
import { Celebration } from '../../../src/features/child-zone/celebration/Celebration';

// Nút Home/Back là chạm đơn (quyết định 2026-11-28); mỗi lần chạm cách nhau quá NAV_DEBOUNCE_MS.
const tap = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
  await act(async () => { jest.advanceTimersByTime(500); });
};
const topicOf = (id: string) => content.lesson(id).topicId;

describe('Back điều hướng (FR-018, FR-020)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('một lần chạm → điều hướng ngay; chạm đúp liên tiếp chỉ tính một', async () => {
    const onBack = jest.fn();
    await render(<NavCorner onBack={onBack} onHome={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('back-button'));
    await fireEvent.press(screen.getByTestId('back-button'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('Game/Lesson → Topic; Celebration → Topic (đúng chủ đề); Topic/Album → Lobby; Lobby không có', () => {
    expect(backTarget('Game', { lessonId: 'animals-pets' }, topicOf)).toEqual({ name: 'Topic', params: { topicId: 'animals' } });
    expect(backTarget('Celebration', { lessonId: 'hello-review' }, topicOf)).toEqual({ name: 'Topic', params: { topicId: 'hello' } });
    expect(backTarget('Topic', { topicId: 'animals' }, topicOf)).toEqual({ name: 'Lobby' });
    expect(backTarget('Album', undefined, topicOf)).toEqual({ name: 'Lobby' });
    expect(backTarget('Lobby', undefined, topicOf)).toBeNull();
  });

  it('Lobby không có nút Back', async () => {
    await render(<Lobby onOpenTopic={jest.fn()} onOpenAlbum={jest.fn()} onOpenParent={jest.fn()} suggestedTopic="hello" />);
    expect(screen.queryByTestId('back-button')).toBeNull();
  });

  it('Topic và Album: chạm Back → về màn trước; chạm Home → về sảnh', async () => {
    const onBack = jest.fn();
    const onHome = jest.fn();
    const topic = await render(<TopicMap topicId="animals" onPlay={jest.fn()} onHome={onHome} onBack={onBack} />);
    await tap('back-button');
    expect(onBack).toHaveBeenCalledTimes(1);
    await tap('home-button');
    expect(onHome).toHaveBeenCalledTimes(1);
    await topic.unmount();
    const onAlbumBack = jest.fn();
    await render(<StickerAlbum onHome={jest.fn()} onBack={onAlbumBack} />);
    await tap('back-button');
    expect(onAlbumBack).toHaveBeenCalledTimes(1);
  });

  it('Celebration: chạm Back → onDone (về Topic)', async () => {
    const onDone = jest.fn();
    await render(<Celebration lessonId="animals-pets" onDone={onDone} onHome={jest.fn()} />);
    await tap('back-button');
    expect(onDone).toHaveBeenCalled();
  });
});
