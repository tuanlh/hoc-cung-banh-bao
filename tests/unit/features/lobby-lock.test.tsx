import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native';

let mockResolvers: (() => void)[] = [];
let mockFail = false;
jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    stopVoice: jest.fn(),
    play: jest.fn(
      () =>
        new Promise<void>((res, rej) => {
          if (mockFail) return rej(new Error('audio lỗi'));
          mockResolvers.push(res);
        }),
    ),
  },
}));

import { AudioManager } from '../../../src/core/audio';
import { content } from '../../../src/core/content';
import { Lobby } from '../../../src/features/child-zone/lobby/Lobby';
import { TopicMap } from '../../../src/features/child-zone/topic/TopicMap';

const flushAudio = async () => {
  while (mockResolvers.length) {
    const r = mockResolvers.shift()!;
    await act(async () => r());
  }
};

const isDisabled = (id: string) => {
  const el = screen.getByTestId(id);
  return el.props.accessibilityState?.disabled === true || el.props['aria-disabled'] === true;
};

describe('Lobby: khoá toàn bộ nút khi bé chạm chủ đề đầu tiên', () => {
  beforeEach(() => {
    mockResolvers = [];
    mockFail = false;
    (AudioManager.play as jest.Mock).mockClear();
  });
  const topics = () => content.topics();

  it('chạm chủ đề -> chuyển cảnh NGAY (không chờ audio); các nút khác bị khoá, không chạm đúp', async () => {
    const onOpenTopic = jest.fn();
    const onOpenAlbum = jest.fn();
    await render(<Lobby onOpenTopic={onOpenTopic} onOpenAlbum={onOpenAlbum} onOpenParent={jest.fn()} suggestedTopic={topics()[0].id} />);
    const [t0, t1] = topics();
    expect(isDisabled(`topic-${t1.id}`)).toBe(false);

    await fireEvent.press(screen.getByTestId(`topic-${t0.id}`));
    expect(onOpenTopic).toHaveBeenCalledWith(t0.id);
    expect(AudioManager.play).not.toHaveBeenCalled(); // audio do TopicMap phát
    await waitFor(() => expect(isDisabled(`topic-${t1.id}`)).toBe(true));
    expect(isDisabled('parent-button')).toBe(true);

    await new Promise((r) => setTimeout(r, 300));
    await fireEvent.press(screen.getByTestId(`topic-${t1.id}`));
    expect(onOpenTopic).toHaveBeenCalledTimes(1);
    expect(onOpenAlbum).not.toHaveBeenCalled();
});
});

describe('TopicMap: đọc tên + intro khi mount, không chặn chọn bài', () => {
  beforeEach(() => {
    mockResolvers = [];
    mockFail = false;
    (AudioManager.play as jest.Mock).mockClear();
    (AudioManager.stopVoice as jest.Mock).mockClear();
  });
  const topic = () => content.topics().find((t) => t.lessons.length > 1)!;

  it('mount phát nameVoiceEn (interrupt) rồi introVoice', async () => {
    const t = topic();
    await render(<TopicMap topicId={t.id} onPlay={jest.fn()} onHome={jest.fn()} />);
    expect(AudioManager.play).toHaveBeenNthCalledWith(1, t.nameVoiceEn, { interrupt: true });
    await flushAudio();
    expect(AudioManager.play).toHaveBeenNthCalledWith(2, t.introVoice);
  });

  it('chọn bài khi đang đọc: dừng intro, không phát phần sau, onPlay được gọi', async () => {
    const t = topic();
    const onPlay = jest.fn();
    await render(<TopicMap topicId={t.id} onPlay={onPlay} onHome={jest.fn()} suggestedLesson={t.lessons[0]} />);
    await fireEvent.press(screen.getByTestId(`lesson-${t.lessons[0]}`));
    expect(AudioManager.stopVoice).toHaveBeenCalledTimes(1);
    expect(onPlay).toHaveBeenCalledWith(t.lessons[0]);
    await flushAudio();
    expect(AudioManager.play).toHaveBeenCalledTimes(1); // intro không phát sau khi đã bị dừng
  });

  it('rời màn khi intro đang đọc thì dừng; intro đã xong thì không cắt audio màn khác', async () => {
    const t = topic();
    await render(<TopicMap topicId={t.id} onPlay={jest.fn()} onHome={jest.fn()} />);
    await screen.unmount();
    expect(AudioManager.stopVoice).toHaveBeenCalledTimes(1);
    (AudioManager.stopVoice as jest.Mock).mockClear();
    await flushAudio();

    await render(<TopicMap topicId={t.id} onPlay={jest.fn()} onHome={jest.fn()} />);
    await flushAudio();
    await flushAudio();
    await screen.unmount();
    expect(AudioManager.stopVoice).not.toHaveBeenCalled();
  });
});

describe('TopicMap: chạm bài đầu tiên thì khoá các bài khác', () => {
  it('bài khác bị khoá, onPlay chỉ gọi một lần', async () => {
    const topic = content.topics().find((t) => t.lessons.length > 1)!;
    const onPlay = jest.fn();
    await render(<TopicMap topicId={topic.id} onPlay={onPlay} onHome={jest.fn()} suggestedLesson={topic.lessons[0]} />);
    await fireEvent.press(screen.getByTestId(`lesson-${topic.lessons[0]}`));
    expect(onPlay).toHaveBeenCalledWith(topic.lessons[0]);
    await waitFor(() => expect(isDisabled(`lesson-${topic.lessons[1]}`)).toBe(true));
    await new Promise((r) => setTimeout(r, 300));
    await fireEvent.press(screen.getByTestId(`lesson-${topic.lessons[1]}`));
    expect(onPlay).toHaveBeenCalledTimes(1);
  });
});
