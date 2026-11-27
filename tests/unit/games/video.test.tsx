import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

const mockListeners: Record<string, () => void> = {};
jest.mock('expo-video', () => {
  const R = require('react');
  const { View } = require('react-native');
  return {
    useVideoPlayer: () => ({
      loop: false,
      play: jest.fn(),
      addListener: (ev: string, cb: () => void) => {
        mockListeners[ev] = cb;
        return { remove: jest.fn() };
      },
    }),
    VideoView: (props: object) => R.createElement(View, { testID: 'video-view', ...props }),
  };
});
const mockSuspend = jest.fn();
const mockResume = jest.fn();
jest.mock('../../../src/core/audio', () => ({
  AudioManager: { play: jest.fn(), suspendMusic: () => mockSuspend(), resumeMusic: () => mockResume() },
}));
const mockVideo = jest.fn((): number | undefined => 1);
jest.mock('../../../src/core/content', () => ({
  assets: { image: () => 1, audio: () => 1, video: () => mockVideo() },
}));

import { VideoGame, paramsSchema, videoFrame } from '../../../src/games/video';

describe('video', () => {
  beforeEach(() => mockVideo.mockReturnValue(1));

  it('không có nút điều khiển', async () => {
    const api = makeApi();
    await render(<VideoGame lesson={mkLesson('video', ['song'])} step={stepOf(mkLesson('video', ['song']))} params={paramsSchema.parse({ src: 'songs/abc' })} api={api} />);
    expect(screen.getByTestId('video-view').props.nativeControls).toBe(false);
  });

  it('khung 16:9 lớn nhất nằm gọn trong vùng chơi (không dải đen)', () => {
    for (const [w, h] of [[752, 328], [640, 360], [1200, 300]]) {
      const f = videoFrame(w, h);
      expect(f.width).toBeLessThanOrEqual(w);
      expect(f.height).toBeLessThanOrEqual(h);
      expect(f.width / f.height).toBeCloseTo(16 / 9, 1);
    }
  });

  it('phát hết -> api.complete() (ăn mừng + trao thưởng do host)', async () => {
    const api = makeApi();
    await render(<VideoGame lesson={mkLesson('video', ['song'])} step={stepOf(mkLesson('video', ['song']))} params={paramsSchema.parse({ src: 'songs/abc' })} api={api} />);
    expect(api.complete).not.toHaveBeenCalled();
    mockListeners.playToEnd();
    expect(api.complete).toHaveBeenCalledTimes(1);
  });

  it('tắt nhạc nền khi video mount, khôi phục khi unmount', async () => {
    mockSuspend.mockClear();
    mockResume.mockClear();
    const api = makeApi();
    const l = mkLesson('video', ['song']);
    const r = await render(<VideoGame lesson={l} step={stepOf(l)} params={paramsSchema.parse({ src: 'songs/abc' })} api={api} />);
    expect(mockSuspend).toHaveBeenCalledTimes(1);
    expect(mockResume).not.toHaveBeenCalled();
    await r.unmount();
    expect(mockResume).toHaveBeenCalledTimes(1);
  });

  it('thiếu file video: không kẹt bé, hoàn thành luôn', async () => {
    mockVideo.mockReturnValue(undefined);
    const api = makeApi();
    await render(<VideoGame lesson={mkLesson('video', ['song'])} step={stepOf(mkLesson('video', ['song']))} params={paramsSchema.parse({ src: 'x' })} api={api} />);
    expect(api.complete).toHaveBeenCalledTimes(1);
  });
});
