import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn(() => Promise.resolve()), stopAll: jest.fn(), stopVoice: jest.fn() } }));

import { backTarget } from '../../../src/app-shell/navigation';
import { content } from '../../../src/core/content';
import { BACK_HOLD_SECONDS, NavCorner } from '../../../src/core/ui-kit';
import { Lobby } from '../../../src/features/child-zone/lobby/Lobby';
import { StickerAlbum } from '../../../src/features/child-zone/sticker-album/StickerAlbum';
import { TopicMap } from '../../../src/features/child-zone/topic/TopicMap';
import { Celebration } from '../../../src/features/child-zone/celebration/Celebration';

const touch = { nativeEvent: { pageX: 10, pageY: 10, touches: [] } };
const hold = async (id: string, seconds: number) => {
  await fireEvent(screen.getByTestId(id), 'touchStart', touch);
  await act(async () => { jest.advanceTimersByTime(seconds * 1000 + 10); });
  await fireEvent(screen.getByTestId(id), 'touchEnd', touch);
};
const topicOf = (id: string) => content.lesson(id).topicId;

describe('Back điều hướng (FR-018, FR-020)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('chạm nhanh / giữ < 1 s → KHÔNG điều hướng; giữ ≥ ~1 s → điều hướng', async () => {
    const onBack = jest.fn();
    await render(<NavCorner onBack={onBack} onHome={jest.fn()} />);
    await hold('back-button', 0.05);
    await hold('back-button', BACK_HOLD_SECONDS * 0.6);
    expect(onBack).not.toHaveBeenCalled();
    await hold('back-button', BACK_HOLD_SECONDS);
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

  it('Topic và Album: giữ Back → về màn trước; nút nhà vẫn cần giữ 2 s', async () => {
    const onBack = jest.fn();
    const onHome = jest.fn();
    const topic = await render(<TopicMap topicId="animals" onPlay={jest.fn()} onHome={onHome} onBack={onBack} />);
    await hold('back-button', BACK_HOLD_SECONDS);
    expect(onBack).toHaveBeenCalledTimes(1);
    await hold('home-button', 1);
    expect(onHome).not.toHaveBeenCalled();
    await hold('home-button', 2);
    expect(onHome).toHaveBeenCalledTimes(1);
    await topic.unmount();
    const onAlbumBack = jest.fn();
    await render(<StickerAlbum onHome={jest.fn()} onBack={onAlbumBack} />);
    await hold('back-button', BACK_HOLD_SECONDS);
    expect(onAlbumBack).toHaveBeenCalledTimes(1);
  });

  it('Celebration: giữ Back → onDone (về Topic)', async () => {
    const onDone = jest.fn();
    await render(<Celebration lessonId="animals-pets" onDone={onDone} onHome={jest.fn()} />);
    await hold('back-button', BACK_HOLD_SECONDS);
    expect(onDone).toHaveBeenCalled();
  });
});
