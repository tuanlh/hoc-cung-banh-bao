// Intro chủ đề qua điều hướng THẬT (native-stack + navRef.reset như App.tsx) và AudioManagerImpl THẬT
// (chỉ thay player expo-audio bằng player giả): bắt các lỗi mà mock AudioManager.play không thấy
// (cleanup màn cũ cắt giọng, thứ tự effect, hàng đợi giọng, StrictMode chạy effect hai lần).
import React, { StrictMode, useMemo } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

const mockEvents: string[] = [];
const mockPlayers: Record<string, { end: () => void }> = {};
jest.mock('../../../src/core/audio', () => {
  const { AudioManagerImpl } = jest.requireActual('../../../src/core/audio/AudioManager');
  const names: Record<number, string> = {};
  const ids: Record<string, number> = {};
  const factory = (src: number) => {
    const ref = names[src];
    const p = { end: () => {} };
    return {
      play: () => {
        mockEvents.push(`play:${ref}`);
        mockPlayers[ref] = p;
      },
      stop: () => mockEvents.push(`stop:${ref}`),
      setVolume: () => {},
      setLoop: () => {},
      onEnd: (cb: () => void) => {
        p.end = cb;
      },
      release: () => {},
    };
  };
  const resolve = (r: string) => {
    if (!(r in ids)) {
      ids[r] = Object.keys(ids).length + 1;
      names[ids[r]] = r;
    }
    return ids[r];
  };
  return { AudioManager: new AudioManagerImpl(factory, resolve) };
});

import { content } from '../../../src/core/content';
import { AudioManager } from '../../../src/core/audio';
import { BACK_HOLD_SECONDS, setTapSfx } from '../../../src/core/ui-kit';
import { GameHost } from '../../../src/games/engine';
import '../../../src/games';
import { Lobby } from '../../../src/features/child-zone/lobby/Lobby';
import { TopicMap } from '../../../src/features/child-zone/topic/TopicMap';

type Params = Record<string, object | undefined>;
const Stack = createNativeStackNavigator<Params>();
const wait = (ms: number) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
/** Sự kiện giọng (play/stop) kể từ lần phát `ref` cuối cùng (bỏ âm chạm). */
const since = (ref: string) => mockEvents.slice(mockEvents.lastIndexOf(`play:${ref}`)).filter((e) => !e.endsWith('sfx/tap'));

function GameScreen({ lessonId, onBack }: { lessonId: string; onBack(): void }) {
  const lesson = useMemo(() => content.lesson(lessonId), [lessonId]);
  return <GameHost lesson={lesson} onComplete={() => {}} onExit={() => {}} onBack={onBack} />;
}

function renderApp(initial: 'Lobby' | 'Game', lessonId?: string, strict = false) {
  const navRef = createNavigationContainerRef<Params>();
  const go = (name: string, params?: object) => (navRef.reset as (s: object) => void)({ index: 0, routes: [{ name, params }] });
  const tree = (
    <NavigationContainer ref={navRef}>
      <Stack.Navigator initialRouteName={initial} screenOptions={{ headerShown: false, animation: 'fade_from_bottom', animationDuration: 350 }}>
        <Stack.Screen name="Lobby">
          {() => <Lobby onOpenTopic={(topicId) => go('Topic', { topicId })} onOpenAlbum={() => {}} onOpenParent={() => {}} />}
        </Stack.Screen>
        <Stack.Screen name="Topic">
          {({ route }) => (
            <TopicMap topicId={(route.params as { topicId: string }).topicId} onPlay={(id) => go('Game', { lessonId: id })} onHome={() => go('Lobby')} />
          )}
        </Stack.Screen>
        <Stack.Screen name="Game" initialParams={lessonId ? { lessonId } : undefined}>
          {({ route }) => {
            const id = (route.params as { lessonId: string }).lessonId;
            return <GameScreen lessonId={id} onBack={() => go('Topic', { topicId: content.lesson(id).topicId })} />;
          }}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

beforeEach(() => {
  AudioManager.stopAll();
  mockEvents.length = 0;
  setTapSfx(() => {
    AudioManager.play('sfx/tap', { channel: 'sfx' });
  });
});

describe('Intro chủ đề phát thật khi vào màn Topic', () => {
  it.each([false, true])('Lobby -> chạm chủ đề -> tên EN rồi intro VI, không bị cắt (StrictMode=%s)', async (strict) => {
    await renderApp('Lobby', undefined, strict);
    const t = content.topics()[0];
    await fireEvent.press(screen.getByTestId(`topic-${t.id}`));
    await wait(50);
    expect(screen.getByTestId('topic-map')).toBeTruthy();
    expect(since(t.nameVoiceEn)).toEqual([`play:${t.nameVoiceEn}`]);

    await act(async () => mockPlayers[t.nameVoiceEn].end());
    await wait(20);
    expect(since(t.introVoice)).toEqual([`play:${t.introVoice}`]);
    await act(async () => mockPlayers[t.introVoice].end());
    await wait(20);
    // StrictMode: chuỗi intro của lượt effect đã bị huỷ không được phát tiếp (trước đây phát intro hai lần)
    expect(mockEvents.filter((e) => e === `play:${t.introVoice}`)).toHaveLength(1);
  });

  it.each(content.topics().map((t) => [t.lessons[0]]))(
    'Game %s -> giữ Back -> Topic: dọn dẹp của Game không cắt intro',
    async (lessonId) => {
      await renderApp('Game', lessonId);
      await wait(50);
      const intro = content.lesson(lessonId).script.intro;
      await act(async () => mockPlayers[intro]?.end());
      await wait(100);
      await fireEvent(screen.getByTestId('back-button'), 'touchStart', { nativeEvent: { pageX: 10, pageY: 10, touches: [] } });
      await wait(BACK_HOLD_SECONDS * 1000 + 100);
      expect(screen.getByTestId('topic-map')).toBeTruthy();
      const t = content.topics().find((x) => x.id === content.lesson(lessonId).topicId)!;
      expect(since(t.nameVoiceEn)).toEqual([`play:${t.nameVoiceEn}`]);
    },
    10000,
  );
});
