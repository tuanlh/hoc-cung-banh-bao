import React from 'react';
import { render, screen } from '@testing-library/react-native';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn(() => Promise.resolve()), stopVoice: jest.fn(), stopAll: jest.fn() } }));

import { content } from '../../../src/core/content';
import { useProgress } from '../../../src/core/progress';
import { Lobby, TROPHY_DIM_OPACITY } from '../../../src/features/child-zone/lobby/Lobby';

const finishTopic = (topicId: string) => {
  const t = content.topics().find((x) => x.id === topicId)!;
  for (const id of t.lessons) for (const i of [0, 1, 2] as const) useProgress.getState().completeGame(id, i);
};
const mount = () => render(<Lobby onOpenTopic={jest.fn()} onOpenAlbum={jest.fn()} onOpenParent={jest.fn()} suggestedTopic="hello" />);

describe('cúp chủ đề ở Lobby (FR-034)', () => {
  beforeEach(() => useProgress.getState().reset());

  it('chưa xong: cúp mờ ≈ 35%, xám; không có chữ', async () => {
    await mount();
    const dim = screen.getByTestId('topic-trophy-dim-hello');
    expect(dim).toBeTruthy();
    expect(screen.queryByTestId('topic-trophy-lit-hello')).toBeNull();
    expect(TROPHY_DIM_OPACITY).toBeCloseTo(0.35);
  });

  it('xong mọi bài (gồm review) 3 sao: cúp sáng', async () => {
    finishTopic('hello');
    await mount();
    expect(screen.getByTestId('topic-trophy-lit-hello')).toBeTruthy();
  });

  it('thiếu review (chỉ bài thường 3 sao): cúp vẫn mờ', async () => {
    const t = content.topics().find((x) => x.id === 'hello')!;
    for (const id of t.lessons.filter((l) => l !== 'hello-review')) for (const i of [0, 1, 2] as const) useProgress.getState().completeGame(id, i);
    await mount();
    expect(screen.getByTestId('topic-trophy-dim-hello')).toBeTruthy();
  });
});
