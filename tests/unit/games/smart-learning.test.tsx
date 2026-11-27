import React from 'react';
import { Pressable, View } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { z } from 'zod';
import { makeApi, mkItem, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    preload: jest.fn(async () => {}),
    play: jest.fn(async () => {}),
    stopAll: jest.fn(),
    stopVoice: jest.fn(),
    stopMusic: jest.fn(),
    unload: jest.fn(),
  },
}));
jest.mock('../../../src/core/content', () => ({
  assets: { image: () => 1, audio: () => 1, video: () => 1 },
  content: {
    lesson: jest.fn(() => ({ id: 'l1', reward: 's1', estimatedMinutes: 1 })),
    orderedLessonIds: () => ['l1'],
  },
}));

import { AudioManager } from '../../../src/core/audio';
import { useProgress } from '../../../src/core/progress';
import {
  ADAPTIVE_POINT_MS,
  ADAPTIVE_PROMPT_MS,
  GameHost,
  clearRegistry,
  defineLegacyGame,
  isAdaptiveScaffoldActive,
  registerGame,
  type GameDefinition,
} from '../../../src/games/engine';
import { FindIt, buildRounds as buildFindRounds, paramsSchema as findP } from '../../../src/games/find-it';
import { ShadowMatch, buildRounds as buildShadowRounds, paramsSchema as shadowP } from '../../../src/games/shadow-match';
import { FeedMascot, buildRounds as buildFeedRounds, paramsSchema as feedP } from '../../../src/games/feed-mascot';
import { TapToHear, paramsSchema as tapP } from '../../../src/games/tap-to-hear';
import { PopBalloons, paramsSchema as popP } from '../../../src/games/pop-balloons';

const playMock = AudioManager.play as jest.Mock;

beforeEach(() => {
  useProgress.getState().reset();
  playMock.mockClear();
  (AudioManager.stopVoice as jest.Mock).mockClear();
});

describe('isAdaptiveScaffoldActive & GameHost mastery/scaffolding', () => {
  const apple = mkItem('apple');
  const banana = mkItem('banana');
  const lesson = mkLesson('tap-to-hear', ['apple', 'banana']);

  const setupHost = async () => {
    let apiRef!: import('../../../src/games/engine').GameApi;
    const Probe: GameDefinition<object>['Component'] = ({ api }) => {
      apiRef = api;
      const ref = React.useRef<React.ComponentRef<typeof View>>(null);
      React.useEffect(() => {
        api.setHintTarget(ref, 'vi/prompt', undefined, { itemId: 'apple' });
      }, [api]);
      return (
        <View ref={ref} collapsable={false}>
          <Pressable testID="ok" onPress={() => void api.reportAnswer(true, apple)} />
          <Pressable testID="wrong" onPress={() => void api.reportAnswer(false, banana)} />
        </View>
      );
    };
    clearRegistry();
    registerGame(
      defineLegacyGame({
        type: 'tap-to-hear',
        paramsSchema: z.object({}),
        itemRules: { min: 1, max: 6, kinds: ['word'] },
        Component: Probe,
      }),
    );
    const r = await render(<GameHost lesson={lesson} onComplete={jest.fn()} onExit={jest.fn()} />);
    await waitFor(() => expect(apiRef).toBeTruthy());
    return { api: apiRef, unmount: r.unmount };
  };

  it('isAdaptiveScaffoldActive bật khi sai trong lượt hoặc từ từng yếu trước đó', () => {
    expect(isAdaptiveScaffoldActive('apple', 0, {})).toBe(false);
    expect(isAdaptiveScaffoldActive('apple', 1, {})).toBe(true);
    expect(
      isAdaptiveScaffoldActive('apple', 0, {
        apple: { exposures: 2, firstTryCorrect: 1, wrongCount: 1, streak: 0, lastSeenAt: '2026-11-26T00:00:00Z' },
      }),
    ).toBe(true);
    expect(
      isAdaptiveScaffoldActive('apple', 0, {
        apple: { exposures: 2, firstTryCorrect: 2, wrongCount: 0, streak: 2, lastSeenAt: '2026-11-26T00:00:00Z' },
      }),
    ).toBe(false);
  });

  it('GameHost ghi nhận firstTry=true khi đúng ngay, streak-sparkle hiện, và firstTry=false sau khi chọn sai', async () => {
    const h = await setupHost();
    await fireEvent.press(screen.getByTestId('ok'));
    await waitFor(() => expect(screen.getByTestId('streak-sparkle')).toBeTruthy());
    expect(useProgress.getState().itemMastery.apple).toMatchObject({
      exposures: 1,
      firstTryCorrect: 1,
      wrongCount: 0,
      streak: 1,
    });

    // Sang lượt sai trước rồi mới đúng -> firstTry=false
    await new Promise((r) => setTimeout(r, 800));
    await fireEvent.press(screen.getByTestId('wrong'));
    await new Promise((r) => setTimeout(r, 320));
    await fireEvent.press(screen.getByTestId('ok'));
    await waitFor(() => expect(useProgress.getState().itemMastery.apple.wrongCount).toBe(1));
    expect(useProgress.getState().itemMastery.apple.streak).toBe(0);
    await h.unmount();
  });

  it('sayItem truyền interrupt: true để không chồng giọng đọc cũ', async () => {
    const h = await setupHost();
    playMock.mockClear();
    await h.api.sayItem(apple);
    expect(playMock).toHaveBeenCalledWith('en/apple', { interrupt: true, track: true });
    await h.unmount();
  });

  it('adaptive scaffolding rút ngắn thời gian gợi ý khi bé từng yếu từ mục tiêu', async () => {
    jest.useFakeTimers();
    try {
      useProgress.getState().recordItemOutcome('apple', false, '2026-11-26T00:00:00Z');
      let apiRef!: import('../../../src/games/engine').GameApi;
      const Probe: GameDefinition<object>['Component'] = ({ api }) => {
        apiRef = api;
        const ref = React.useRef<React.ComponentRef<typeof View>>(null);
        React.useEffect(() => {
          if (ref.current) {
            (ref.current as unknown as { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void }).measureInWindow = (cb) =>
              cb(200, 140, 120, 120);
          }
          api.setHintTarget(ref, 'vi/prompt', undefined, { itemId: 'apple' });
        }, [api]);
        return <View ref={ref} collapsable={false} testID="probe" />;
      };
      clearRegistry();
      registerGame(
        defineLegacyGame({
          type: 'tap-to-hear',
          paramsSchema: z.object({}),
          itemRules: { min: 1, max: 6, kinds: ['word'] },
          Component: Probe,
        }),
      );
      const { unmount } = await render(<GameHost lesson={lesson} onComplete={jest.fn()} onExit={jest.fn()} />);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(10);
      });
      expect(apiRef).toBeTruthy();
      playMock.mockClear();

      // Trước mốc thích ứng: chưa phát prompt sớm
      await act(async () => {
        await jest.advanceTimersByTimeAsync(ADAPTIVE_PROMPT_MS - 100);
      });
      expect(playMock).not.toHaveBeenCalledWith('vi/prompt', expect.anything());
      expect(playMock).not.toHaveBeenCalledWith('vi/prompt');

      // Tới mốc ADAPTIVE_PROMPT_MS (2800ms < 5000ms): nhắc lại lời gợi ý + highlight
      await act(async () => {
        await jest.advanceTimersByTimeAsync(150);
      });
      expect(playMock).toHaveBeenCalledWith('vi/prompt', undefined);
      expect(screen.queryByTestId('pointer-arrow')).toBeNull();

      // Tới mốc ADAPTIVE_POINT_MS (4500ms < 8000ms): hiện mũi tên chỉ vào đích
      await act(async () => {
        await jest.advanceTimersByTimeAsync(ADAPTIVE_POINT_MS - ADAPTIVE_PROMPT_MS);
      });
      expect(screen.getByTestId('pointer-arrow')).toBeTruthy();
      await unmount();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('spaced repetition & clean match audio reinforcement across games', () => {
  const items = ['dog', 'cat', 'bird', 'cow'].map((id) => mkItem(id));
  const mastery = {
    dog: { exposures: 3, firstTryCorrect: 3, wrongCount: 0, streak: 3, lastSeenAt: '2026-11-26T10:00:00Z' },
    cat: { exposures: 3, firstTryCorrect: 3, wrongCount: 0, streak: 3, lastSeenAt: '2026-11-26T10:00:00Z' },
    bird: { exposures: 2, firstTryCorrect: 0, wrongCount: 2, streak: 0, lastSeenAt: '2026-11-26T10:00:00Z' },
    cow: { exposures: 1, firstTryCorrect: 0, wrongCount: 1, streak: 0, lastSeenAt: '2026-11-26T10:00:00Z' },
  };

  it('buildRounds của find-it, shadow-match, feed-mascot ưu tiên từ bé từng nhầm', () => {
    const f = buildFindRounds(items, 2, 3, () => 0, mastery);
    expect(new Set(f.map((r) => r.target.id))).toEqual(new Set(['bird', 'cow']));

    const s = buildShadowRounds(items, 2, 3, () => 0, mastery);
    expect(new Set(s.map((r) => r.target.id))).toEqual(new Set(['bird', 'cow']));

    const m = buildFeedRounds(items, 2, 3, () => 0, mastery);
    expect(new Set(m.map((r) => r.target.id))).toEqual(new Set(['bird', 'cow']));
  });

  it('find-it, shadow-match, feed-mascot, pop-balloons phát lại từ EN sau khi chọn đúng và gửi itemId vào setHintTarget', async () => {
    // find-it
    const fApi = makeApi();
    const fLesson = mkLesson('find-it', ['a', 'b']);
    await render(<FindIt lesson={fLesson} step={stepOf(fLesson)} params={findP.parse({ choices: 2, rounds: 1 })} api={fApi} />);
    await waitFor(() => expect(fApi.setHintTarget).toHaveBeenCalled());
    const fTarget = fApi.setHintTarget.mock.calls[0][3]?.itemId;
    expect(fTarget).toBeDefined();
    fApi.sayItem.mockClear();
    await fireEvent.press(screen.getByTestId(`choice-${fTarget}`));
    await waitFor(() => expect(fApi.complete).toHaveBeenCalledTimes(1));
    expect(fApi.sayItem).toHaveBeenCalledWith(expect.objectContaining({ id: fTarget }));

    // shadow-match
    const sApi = makeApi();
    const sLesson = mkLesson('shadow-match', ['a', 'b']);
    await render(<ShadowMatch lesson={sLesson} step={stepOf(sLesson)} params={shadowP.parse({ choices: 2, rounds: 1 })} api={sApi} />);
    await waitFor(() => expect(sApi.setHintTarget).toHaveBeenCalled());
    const sTarget = sApi.setHintTarget.mock.calls[0][3]?.itemId ?? '';
    expect(sTarget).not.toBe('');
    await fireEvent.press(screen.getByTestId(`choice-${sTarget}`));
    await waitFor(() => expect(sApi.complete).toHaveBeenCalledTimes(1));
    expect(sApi.sayItem).toHaveBeenCalledWith(expect.objectContaining({ id: sTarget }));

    // feed-mascot
    const fmApi = makeApi();
    const fmLesson = mkLesson('feed-mascot', ['a', 'b']);
    await render(<FeedMascot lesson={fmLesson} step={stepOf(fmLesson)} params={feedP.parse({ choices: 2, rounds: 2 })} api={fmApi} />);
    await waitFor(() => expect(fmApi.setHintTarget).toHaveBeenCalled());
    const fmTarget1 = fmApi.setHintTarget.mock.calls[0][3]?.itemId ?? '';
    expect(fmTarget1).not.toBe('');
    await fireEvent.press(screen.getByTestId(`choice-${fmTarget1}`));
    await waitFor(() => expect(fmApi.sayItem).toHaveBeenCalledWith(expect.objectContaining({ id: fmTarget1 })));

    // pop-balloons
    const pApi = makeApi();
    const pLesson = mkLesson('pop-balloons', ['a', 'b', 'c']);
    await render(<PopBalloons lesson={pLesson} step={stepOf(pLesson)} params={popP.parse({ balloons: 3, maxOnScreen: 3, rounds: 1 })} api={pApi} />);
    await waitFor(() => expect(pApi.setHintTarget).toHaveBeenCalled());
    const pTarget = pApi.setHintTarget.mock.calls[0][3]?.itemId ?? '';
    expect(pTarget).not.toBe('');
    pApi.sayItem.mockClear();
    await fireEvent.press(screen.getByTestId(`balloon-${pTarget}`));
    await waitFor(() => expect(pApi.complete).toHaveBeenCalledTimes(1));
    expect(pApi.sayItem).toHaveBeenCalledWith(expect.objectContaining({ id: pTarget }));
  });

  it('tap-to-hear chờ đọc xong chữ cái mới hoàn thành (không cắt tiếng "as in ...")', async () => {
    let finishSay: () => void = () => {};
    const api = makeApi({
      sayItem: jest.fn(() => new Promise<void>((r) => { finishSay = r; })),
    });
    const lesson = mkLesson('tap-to-hear', ['letter-a'], {}, { kind: 'letter', letter: 'A' });
    await render(<TapToHear lesson={lesson} step={stepOf(lesson)} params={tapP.parse({ perScene: 4 })} api={api} />);
    await fireEvent.press(screen.getByTestId('item-letter-a'));
    await new Promise((r) => setTimeout(r, 500));
    expect(api.complete).not.toHaveBeenCalled();

    await act(async () => {
      finishSay();
    });
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1), { timeout: 1500 });
  });
});
