import React from 'react';
import { StyleSheet, View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useSettings } from '../../../src/core/storage/settings';
import type { PropCue } from '../../../src/core/teacher-call/schema';

jest.mock('react-native-reanimated', () => {
  const { View: RNView } = require('react-native');
  return {
    __esModule: true,
    default: { View: RNView },
    View: RNView,
    Easing: { out: (f: unknown) => f, inOut: (f: unknown) => f, quad: (t: number) => t, sin: (t: number) => t },
    cancelAnimation: jest.fn(),
    useSharedValue: (init: number) => ({ value: init }),
    useAnimatedStyle: (fn: () => object) => fn(),
    withTiming: (v: number) => v,
    withSpring: (v: number) => v,
    withRepeat: (v: number) => v,
    withSequence: (...vals: number[]) => vals[vals.length - 1],
  };
});

jest.mock('../../../src/core/audio', () => ({
  AudioManager: {
    play: jest.fn(async () => undefined),
    stopAll: jest.fn(),
    suspendMusic: jest.fn(),
    resumeMusic: jest.fn(),
  },
}));
import { AudioManager } from '../../../src/core/audio';

const mockPlayer = { loop: false, timeUpdateEventInterval: 0.5, volume: 1, play: jest.fn(), pause: jest.fn(), addListener: () => ({ remove: jest.fn() }) };
jest.mock('expo-video', () => {
  const R = require('react');
  const { View: RNView } = require('react-native');
  return {
    useVideoPlayer: (_src: number, setup?: (p: typeof mockPlayer) => void) => {
      setup?.(mockPlayer);
      return mockPlayer;
    },
    VideoView: (props: object) => R.createElement(RNView, { testID: 'video-view', ...props }),
  };
});

const mockMusicVolume = jest.fn<number | undefined, []>(() => undefined);
jest.mock('../../../modules/banhbao-device', () => ({
  musicVolume: () => mockMusicVolume(),
  bootId: () => undefined,
  elapsedMs: () => undefined,
}));

import { END_BUTTON_SIZE, END_BUTTON_VISUAL_SIZE } from '../../../src/features/teacher-call/CallBottomBar';
import { CallScreen, PIP_TOP_OFFSET, callFrame } from '../../../src/features/teacher-call/CallScreen';
import { IncomingCallScreen, INTRO_VOICE_REF, RING_REF } from '../../../src/features/teacher-call/IncomingCallScreen';

const CUES: PropCue[] = [
  { id: 'c1', startMs: 60_000, endMs: 70_000, listenStartMs: 64_000, image: 'hello/hello', label: 'Hello!', kind: 'phrase' },
];
const base = { source: 1, poster: 2, positionMs: 65_000, paused: false, onPosition: jest.fn(), onVideoEnd: jest.fn(), onError: jest.fn() };

beforeEach(() => {
  jest.clearAllMocks();
  mockMusicVolume.mockReturnValue(undefined);
  mockPlayer.volume = 1;
});

describe('CallScreen', () => {
  it('thanh trên: tên + đồng hồ mm:ss; video cover, không điều khiển native', async () => {
    await render(<CallScreen {...base} onEndTap={jest.fn()} />);
    expect(screen.getByText('Teacher Anna')).toBeTruthy();
    expect(screen.getByTestId('call-clock').props.children).toBe('01:05');
    const v = screen.getByTestId('video-view');
    expect(v.props.contentFit).toBe('cover');
    expect(v.props.nativeControls).toBe(false);
  });

  it('chỉ MỘT nút (kết thúc) ≥120dp; chạm đơn gọi 1 lần, chạm đúp không gọi lại; đạo cụ không làm tăng số nút', async () => {
    const onEndTap = jest.fn();
    await render(<CallScreen {...base} topicId="hello" propCues={CUES} onEndTap={onEndTap} />);
    expect(screen.getByTestId('call-prop-stage')).toBeTruthy();
    const btn = screen.getByTestId('call-end');
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(btn.props.style).toMatchObject({ width: END_BUTTON_SIZE, height: END_BUTTON_SIZE });
    expect(END_BUTTON_SIZE).toBeGreaterThanOrEqual(120);
    expect(END_BUTTON_VISUAL_SIZE).toBe(72);
    expect(screen.getByTestId('call-end-visual').props.style).toMatchObject({ width: 72, height: 72 });
    await fireEvent.press(screen.getByTestId('call-prop-tap'));
    expect(onEndTap).not.toHaveBeenCalled();
    await fireEvent.press(btn);
    await fireEvent.press(btn);
    expect(onEndTap).toHaveBeenCalledTimes(1);
  });

  it('chạm ngoài nút kết thúc bị bỏ qua (video/thanh trên không nhận chạm)', async () => {
    const onEndTap = jest.fn();
    await render(<CallScreen {...base} onEndTap={onEndTap} />);
    expect(screen.getByTestId('video-view').props.pointerEvents).toBe('none');
    expect(screen.getByTestId('call-topbar').props.pointerEvents).toBe('none');
    await fireEvent.press(screen.getByTestId('call-topbar'));
    await fireEvent.press(screen.getByTestId('video-view'));
    expect(onEndTap).not.toHaveBeenCalled();
  });

  it('cửa sổ ngang (màn lớn bỏ qua khoá hướng / xoay thất bại): khung 9:16 contain, vẫn đủ thanh trên + đạo cụ, một nút', async () => {
    const size = jest
      .spyOn(require('react-native/Libraries/Utilities/useWindowDimensions'), 'default')
      .mockReturnValue({ width: 1280, height: 800, scale: 2, fontScale: 1 });
    await render(<CallScreen {...base} topicId="hello" propCues={CUES} onEndTap={jest.fn()} />);
    expect(screen.getByTestId('video-view').props.contentFit).toBe('contain');
    expect(screen.getByTestId('call-backdrop')).toBeTruthy();
    expect(screen.getByTestId('call-topbar')).toBeTruthy();
    expect(screen.getByTestId('call-prop-stage')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    size.mockRestore();
  });

  it('hình dạng cửa sổ quyết định cắt hay chừa viền video', () => {
    expect(callFrame(360, 800)).toEqual({ wide: false, contain: false }); // điện thoại dọc: phủ màn
    expect(callFrame(800, 1280)).toEqual({ wide: false, contain: false });
    expect(callFrame(768, 1024)).toEqual({ wide: false, contain: false });
    expect(callFrame(840, 900)).toEqual({ wide: false, contain: true }); // gần vuông: cover sẽ cắt quá nhiều
    expect(callFrame(800, 360)).toEqual({ wide: true, contain: true });
  });

  it('T303: CameraPip cộng thêm insets.top', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 32, bottom: 0, left: 0, right: 0 }}>
        <CallScreen {...base} pip={<View testID="pip-child" />} onEndTap={jest.fn()} />
      </SafeAreaInsetsContext.Provider>,
    );
    expect(screen.getByTestId('call-pip-box').props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ top: 32 + PIP_TOP_OFFSET })]),
    );
  });

  it('T308: VolumeWarning gắn trong CallScreen với pointerEvents="none" khi hệ thống mute', async () => {
    mockMusicVolume.mockReturnValue(0);
    await render(<CallScreen {...base} onEndTap={jest.fn()} />);
    const vw = screen.getByTestId('volume-warning');
    expect(vw.props.pointerEvents).toBe('none');
  });

  it('T299: suspendMusic khi vào CallScreen, resumeMusic khi unmount; player.volume theo voiceVolume', async () => {
    useSettings.setState({ voiceVolume: 0.65 });
    const { unmount } = await render(<CallScreen {...base} onEndTap={jest.fn()} />);
    expect(AudioManager.suspendMusic).toHaveBeenCalledTimes(1);
    expect(mockPlayer.volume).toBe(0.65);
    await unmount();
    expect(AudioManager.resumeMusic).toHaveBeenCalledTimes(1);
  });
});

describe('IncomingCallScreen audio & mascot (T299, T302)', () => {
  it('phát chuông + lời gọi đến, dừng âm khi nhận cuộc gọi và khi unmount', async () => {
    const onAccept = jest.fn();
    const { unmount } = await render(<IncomingCallScreen poster={2} onAccept={onAccept} />);
    expect(AudioManager.play).toHaveBeenCalledWith(RING_REF, { channel: 'sfx' });
    expect(AudioManager.play).toHaveBeenCalledWith(INTRO_VOICE_REF, { channel: 'voice' });
    await fireEvent.press(screen.getByTestId('call-accept'));
    expect(AudioManager.stopAll).toHaveBeenCalledTimes(1);
    expect(onAccept).toHaveBeenCalledTimes(1);
    await unmount();
    expect(AudioManager.stopAll).toHaveBeenCalledTimes(2);
  });
});

describe('IncomingCallScreen: vòng chuông đồng tâm với mặt cô ở mọi hình dạng cửa sổ', () => {
  it.each([[800, 360], [800, 1280]])('cửa sổ %ix%i', async (width, height) => {
    const spy = jest.spyOn(require('../../../src/core/ui-kit/viewport'), 'useViewport').mockReturnValue({ width, height });
    const { getByTestId, queryByTestId, unmount } = await render(<IncomingCallScreen poster={2} onAccept={() => {}} />);
    const flat = (id: string) => StyleSheet.flatten(getByTestId(id).props.style);
    const [box, ring, face] = [flat('incoming-portrait'), flat('incoming-ring'), flat('incoming-face')];
    expect([box.width, box.height]).toEqual([face.width, face.height]);
    expect(ring.left).toBe((face.width - ring.width) / 2);
    expect(ring.top).toBe((face.height - ring.height) / 2);
    expect(JSON.stringify(ring.transform)).not.toContain('translate');
    expect(queryByTestId('incoming-rotate-hint') !== null).toBe(width > height);
    unmount();
    spy.mockRestore();
  });
});

