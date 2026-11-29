import React from 'react';
import { Pressable, View } from 'react-native';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { z } from 'zod';

const mockCalls: string[] = [];
jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    preload: jest.fn(async () => {
      mockCalls.push('preload');
    }),
    play: jest.fn(async (ref: string) => {
      mockCalls.push(`play:${ref}`);
    }),
    stopAll: jest.fn(() => mockCalls.push('stopAll')),
    stopMusic: jest.fn(),
    unload: jest.fn(),
  },
}));
jest.mock('../../../src/core/content', () => ({
  assets: { image: () => 1, audio: () => 1, video: () => 1 },
}));

import {
  GameHost,
  registerGame,
  defineLegacyGame,
  clearRegistry,
  type GameDefinition,
} from '../../../src/games/engine';
import { AudioManager } from '../../../src/core/audio';
import { mkStep } from './helpers';
import { getSpeakingItem } from '../../../src/games/engine/speakingItem';

const lesson = {
  id: 'l1',
  topicId: 't',
  gameType: 'tap-to-hear',
  itemIds: ['a'],
  items: [
    {
      id: 'a',
      en: 'apple',
      vi: 'táo',
      kind: 'word',
      image: 'x/a',
      audioEn: 'en/apple',
      style: 'cute-cartoon',
    },
  ],
  params: {},
  script: { intro: 'vi/intro', prompt: 'vi/prompt', outro: 'vi/outro' },
  reward: 's',
  estimatedMinutes: 1,
  topic: {},
} as never;

const FakeGame: GameDefinition<object>['Component'] = ({ api }) => {
  const ref = React.useRef<React.ComponentRef<typeof View>>(null);
  React.useEffect(() => api.setHintTarget(ref), [api]);
  return (
    <View ref={ref} collapsable={false}>
      <Pressable testID="finish" onPress={() => api.complete()} />
      <Pressable testID="right" onPress={() => api.reportAnswer(true)} />
    </View>
  );
};

beforeEach(() => {
  mockCalls.length = 0;
  clearRegistry();
  registerGame(defineLegacyGame({
    type: 'tap-to-hear',
    paramsSchema: z.object({}),
    itemRules: { min: 1, max: 6, kinds: ['word'] },
    Component: FakeGame,
  }));
});

const letterItem = {
  id: 'letter-a',
  en: 'A',
  vi: 'chữ A',
  kind: 'letter',
  letter: 'A',
  image: 'x/a',
  audioEn: 'en/letter-a',
  audioEnPhrase: 'en/letter-a-as',
  phraseGapsMs: [60, 20],
  style: 'cute-cartoon',
};
const letterLesson = { ...(lesson as object), itemIds: ['letter-a'], items: [letterItem] } as never;

describe('GameHost đọc chữ cái ghép 2 clip', () => {
  let gameApi: import('../../../src/games/engine').GameApi;
  const Letter: GameDefinition<object>['Component'] = ({ api }) => {
    gameApi = api;
    return (
      <View>
        <Pressable
          testID="full"
          onPress={() => api.sayItem(letterItem as never, { withPhrase: true })}
        />
        <Pressable testID="short" onPress={() => api.sayItem(letterItem as never)} />
      </View>
    );
  };
  beforeEach(() => {
    clearRegistry();
    registerGame(defineLegacyGame({
      type: 'tap-to-hear',
      paramsSchema: z.object({}),
      itemRules: { min: 1, max: 6, kinds: ['letter'] },
      Component: Letter,
    }));
  });

  it('withPhrase: chữ → (lặng) → "as in …" → (lặng) → chữ', async () => {
    await render(<GameHost lesson={letterLesson} onComplete={jest.fn()} onExit={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('full')).toBeTruthy());
    mockCalls.length = 0;
    await fireEvent.press(screen.getByTestId('full'));
    await waitFor(() =>
      expect(mockCalls.filter((c) => c.startsWith('play:en/letter')).length).toBe(3),
    );
    expect(mockCalls.filter((c) => c.startsWith('play:en/letter'))).toEqual([
      'play:en/letter-a',
      'play:en/letter-a-as',
      'play:en/letter-a',
    ]);
  });

  it('không withPhrase (find-it, bóng bay…): chỉ đọc tên chữ', async () => {
    await render(<GameHost lesson={letterLesson} onComplete={jest.fn()} onExit={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('short')).toBeTruthy());
    mockCalls.length = 0;
    await fireEvent.press(screen.getByTestId('short'));
    await new Promise((r) => setTimeout(r, 150));
    expect(mockCalls.filter((c) => c.startsWith('play:en/letter'))).toEqual(['play:en/letter-a']);
  });

  it('chạm lại giữa chừng: huỷ chuỗi cũ, không đọc chồng', async () => {
    await render(<GameHost lesson={letterLesson} onComplete={jest.fn()} onExit={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('full')).toBeTruthy());
    mockCalls.length = 0;
    void gameApi.sayItem(letterItem as never, { withPhrase: true });
    void gameApi.sayItem(letterItem as never, { withPhrase: true }); // chạm lại khi chuỗi đầu còn đang chờ
    await new Promise((r) => setTimeout(r, 250));
    expect(mockCalls.filter((c) => c.startsWith('play:en/letter')).length).toBe(4); // 1 (cũ, bị huỷ sau chữ đầu) + 3 (mới)
  });
});

describe('GameHost + speakingItem', () => {
  it('sayItem bật mục đang đọc, tắt sau khi đọc xong; unmount xoá', async () => {
    let gameApi!: import('../../../src/games/engine').GameApi;
    const Say: GameDefinition<object>['Component'] = ({ api }) => {
      gameApi = api;
      return <View />;
    };
    registerGame(defineLegacyGame({ type: 'tap-to-hear', paramsSchema: z.object({}), Component: Say }));
    const it0 = { id: 'a', en: 'apple', kind: 'word', audioEn: 'en/apple' } as never;
    let release!: () => void;
    const { unmount } = await render(<GameHost lesson={lesson} onComplete={jest.fn()} onExit={jest.fn()} />);
    await waitFor(() => expect(gameApi).toBeTruthy());
    (AudioManager.play as jest.Mock).mockImplementationOnce(() => new Promise<void>((r) => (release = r)));
    const p = gameApi.sayItem(it0);
    expect(getSpeakingItem()).toBe('a');
    release();
    await p;
    expect(getSpeakingItem()).toBeUndefined();
    void gameApi.sayItem(it0);
    (AudioManager.play as jest.Mock).mockImplementationOnce(() => new Promise(() => {}));
    void gameApi.sayItem({ ...(it0 as object), id: 'b' } as never);
    expect(getSpeakingItem()).toBe('b');
    await unmount();
    expect(getSpeakingItem()).toBeUndefined();
  });
});

describe('GameHost + sayPromptWithItem', () => {
  const setup = async () => {
    let gameApi!: import('../../../src/games/engine').GameApi;
    const Say: GameDefinition<object>['Component'] = ({ api }) => {
      gameApi = api;
      return <View />;
    };
    registerGame(defineLegacyGame({ type: 'tap-to-hear', paramsSchema: z.object({}), Component: Say }));
    const r = await render(<GameHost lesson={lesson} onComplete={jest.fn()} onExit={jest.fn()} />);
    await waitFor(() => expect(gameApi).toBeTruthy());
    mockCalls.length = 0;
    return { get api() { return gameApi; }, unmount: r.unmount };
  };
  const apple = { id: 'a', en: 'apple', kind: 'word', audioEn: 'en/apple' } as never;
  const pear = { id: 'p', en: 'pear', kind: 'word', audioEn: 'en/pear' } as never;
  const plays = () => mockCalls.filter((c) => c.startsWith('play:'));

  it('preload thêm -a/-b của câu có {item}', async () => {
    await setup();
    const refs = (AudioManager.preload as jest.Mock).mock.calls.at(-1)[0] as string[];
    expect(refs).toEqual(expect.arrayContaining(['vi/prompt-jigsaw-a', 'vi/prompt-jigsaw-b']));
  });

  it('phát tuần tự a -> EN của mục -> b; speakingItem bật đúng lúc đọc EN', async () => {
    const h = await setup();
    let release!: () => void;
    await h.api.sayPromptWithItem('vi/prompt-x', apple); // mock play resolve ngay
    expect(plays()).toEqual(['play:vi/prompt-x-a', 'play:en/apple', 'play:vi/prompt-x-b']);
    mockCalls.length = 0;
    (AudioManager.play as jest.Mock).mockImplementationOnce(async () => {}); // a
    (AudioManager.play as jest.Mock).mockImplementationOnce(() => new Promise<void>((r) => (release = r))); // EN
    const p = h.api.sayPromptWithItem('vi/prompt-x', apple);
    await waitFor(() => expect(getSpeakingItem()).toBe('a'));
    release();
    await p;
    expect(getSpeakingItem()).toBeUndefined();
  });

  it('từ EN trong câu hướng dẫn dùng trình phát mới (không dùng player dựng sẵn bị câm trên máy thật)', async () => {
    const h = await setup();
    (AudioManager.play as jest.Mock).mockClear();
    await h.api.sayPromptWithItem('vi/prompt-x', apple);
    expect(AudioManager.play).toHaveBeenCalledWith('en/apple', { track: true, fresh: true });
  });

  it('gọi lại giữa chừng huỷ chuỗi cũ', async () => {
    const h = await setup();
    let releaseA!: () => void;
    (AudioManager.play as jest.Mock).mockImplementationOnce((ref: string) => { mockCalls.push(`play:${ref}`); return new Promise<void>((r) => (releaseA = r)); });
    const first = h.api.sayPromptWithItem('vi/prompt-x', apple);
    const second = h.api.sayPromptWithItem('vi/prompt-x', pear);
    releaseA();
    await Promise.all([first, second]);
    expect(plays()).toEqual(['play:vi/prompt-x-a', 'play:vi/prompt-x-a', 'play:en/pear', 'play:vi/prompt-x-b']);
  });

  it('unmount giữa chừng: không phát tiếp', async () => {
    const h = await setup();
    let releaseA!: () => void;
    (AudioManager.play as jest.Mock).mockImplementationOnce((ref: string) => { mockCalls.push(`play:${ref}`); return new Promise<void>((r) => (releaseA = r)); });
    const p = h.api.sayPromptWithItem('vi/prompt-x', apple);
    await h.unmount();
    releaseA();
    await p;
    expect(plays()).toEqual(['play:vi/prompt-x-a']);
    expect(getSpeakingItem()).toBeUndefined();
  });
});

describe('GameHost lifecycle', () => {
  it('preload -> hiện game ngay (không phát lời giới thiệu) -> complete: gọi onComplete ngay, đúng 1 lần', async () => {
    const onComplete = jest.fn();
    await render(<GameHost lesson={lesson} onComplete={onComplete} onExit={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('finish')).toBeTruthy());
    expect(mockCalls).toContain('preload');
    expect(mockCalls.filter((c) => /^play:vi\//.test(c))).toEqual([]);
    await fireEvent.press(screen.getByTestId('finish'));
    await fireEvent.press(screen.getByTestId('finish'));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(mockCalls).not.toContain('play:vi/outro');
  });

  it('step tường minh ưu tiên hơn lesson.games[0]: dùng loại, params; intro (nếu còn trong dữ liệu) bị bỏ qua', async () => {
    const seen: unknown[] = [];
    const Spy: GameDefinition<{ n: number }>['Component'] = ({ step, params }) => {
      seen.push([step.gameType, params.n]);
      return <View />;
    };
    registerGame(
      defineLegacyGame({
        type: 'find-it',
        paramsSchema: z.object({ n: z.number() }),
        Component: Spy,
      }),
    );
    const step = mkStep('find-it', ['a'], { n: 7 }, 'vi/step-intro');
    await render(<GameHost lesson={lesson} step={step} onComplete={jest.fn()} onExit={jest.fn()} />);
    await waitFor(() => expect(seen.length).toBeGreaterThan(0));
    expect(seen[0]).toEqual(['find-it', 7]);
    expect(mockCalls.filter((c) => /^play:vi\//.test(c))).toEqual([]);
  });

  it('trả lời đúng: chỉ phát tiếng chuông ting, không có lời khen giọng nói', async () => {
    await render(<GameHost lesson={lesson} onComplete={jest.fn()} onExit={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('right')).toBeTruthy());
    (AudioManager.play as jest.Mock).mockClear();
    await fireEvent.press(screen.getByTestId('right'));
    await waitFor(() =>
      expect((AudioManager.play as jest.Mock).mock.calls.some((c) => c[0] === 'sfx/ting')).toBe(true),
    );
    const refs = (AudioManager.play as jest.Mock).mock.calls.map((c) => c[0] as string);
    expect(refs.filter((r) => r === 'sfx/ting')).toHaveLength(1);
    expect(refs.some((r) => /praise/.test(r))).toBe(false);
    expect(refs).not.toContain('sfx/pop');
  });

  it('rời bài giải phóng audio; nút nhà có mặt', async () => {
    const { unmount } = await render(
      <GameHost lesson={lesson} onComplete={jest.fn()} onExit={jest.fn()} />,
    );
    expect(screen.getByTestId('home-button')).toBeTruthy();
    await unmount();
    expect(AudioManager.stopAll).toHaveBeenCalled();
    expect(AudioManager.unload).toHaveBeenCalled();
  });
});
