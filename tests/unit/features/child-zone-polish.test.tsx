import React from 'react';
import { render, screen } from '@testing-library/react-native';

jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    play: jest.fn(() => Promise.resolve()),
    stopVoice: jest.fn(),
    stopAll: jest.fn(),
  },
}));

import { content } from '../../../src/core/content';
import { useProgress } from '../../../src/core/progress';
import { Lobby } from '../../../src/features/child-zone/lobby/Lobby';
import { Rest } from '../../../src/features/child-zone/rest/Rest';
import { Splash } from '../../../src/features/child-zone/splash/Splash';
import { StickerAlbum } from '../../../src/features/child-zone/sticker-album/StickerAlbum';
import { TopicMap } from '../../../src/features/child-zone/topic/TopicMap';

describe('Child-zone visual polish', () => {
  beforeEach(() => useProgress.getState().reset());

  it('Lobby: hiển thị chấm tiến độ trực quan không chữ cho từng chủ đề', async () => {
    const first = content.topics()[0];
    await render(<Lobby onOpenTopic={jest.fn()} onOpenAlbum={jest.fn()} onOpenParent={jest.fn()} suggestedTopic={first.id} />);
    expect(screen.getByTestId(`topic-progress-${first.id}`).props.pointerEvents).toBe('none');
  });

  it('TopicMap: vòng sáng gợi ý không chặn chạm quanh bài học gợi ý', async () => {
    const first = content.topics()[0];
    await render(<TopicMap topicId={first.id} onPlay={jest.fn()} onHome={jest.fn()} suggestedLesson={first.lessons[0]} />);
    expect(screen.getByTestId('suggested-glow-ring').props.pointerEvents).toBe('none');
  });

  it('StickerAlbum, Splash và Rest render sạch và unmount không lỗi', async () => {
    await render(<StickerAlbum onHome={jest.fn()} onBack={jest.fn()} />);
    expect(screen.getByTestId('sticker-album')).toBeTruthy();
    await screen.unmount();

    await render(<Splash onDone={jest.fn()} hour={9} />);
    expect(screen.getByTestId('splash')).toBeTruthy();
    await screen.unmount();

    await render(<Rest onOpenParent={jest.fn()} />);
    expect(screen.getByTestId('rest-screen')).toBeTruthy();
    await screen.unmount();
  });
});
