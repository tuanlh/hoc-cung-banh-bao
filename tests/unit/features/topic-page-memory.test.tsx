import React from 'react';
import { act, render } from '@testing-library/react-native';

const mockPlay = jest.fn(() => Promise.resolve());
let mockVoice = false;
jest.mock('../../../src/core/audio', () => ({
  AudioManager: { play: (...a: unknown[]) => (mockPlay as (...x: unknown[]) => Promise<void>)(...a), get isVoicePlaying() { return mockVoice; } },
}));

import { audio as audioMap } from '../../../src/core/content/generated/assetMap.generated';
import { computeMetrics, usePaging } from '../../../src/core/ui-kit';
import {
  FLIP_SFX_MIN_GAP_MS, SWIPE_SFX_REF, SWIPE_SFX_VOLUME, playFlipSfx,
} from '../../../src/core/ui-kit/PagedChoices';
import { recallTopicPage, rememberTopicPage, resetTopicPage } from '../../../src/features/child-zone/topic/pageMemory';
import { topicCardSize } from '../../../src/features/child-zone/topic/TopicMap';

describe('nhớ trang bài theo chủ đề', () => {
  beforeEach(() => resetTopicPage());
  it('nhớ / quên theo chủ đề', () => {
    expect(recallTopicPage('animals')).toBeUndefined();
    rememberTopicPage('animals', 1);
    rememberTopicPage('fruits', 2);
    expect(recallTopicPage('animals')).toBe(1);
    resetTopicPage('animals');
    expect(recallTopicPage('animals')).toBeUndefined();
    expect(recallTopicPage('fruits')).toBe(2);
  });
  it('usePaging: initialPage ưu tiên hơn bài gợi ý và được kẹp vào khoảng hợp lệ', async () => {
    let p!: ReturnType<typeof usePaging>;
    function Host({ init }: { init?: number }) {
      p = usePaging(7, 0, init);
      return null;
    }
    await render(<Host init={1} />);
    expect(p.page).toBe(1);
    await render(<Host init={99} />);
    expect(p.page).toBe(2);
    await render(<Host />);
    expect(p.page).toBe(0); // không nhớ gì => trang của bài gợi ý
    await act(async () => p.next());
  });
});

describe('cỡ thẻ chủ đề (A22 800x360)', () => {
  const M = computeMetrics(800, 360);
  it('thẻ >= 96dp', () => {
    expect(topicCardSize(M)).toBeGreaterThanOrEqual(96);
  });
});

describe('âm thanh vuốt trang', () => {
  beforeEach(() => {
    mockPlay.mockClear();
    mockVoice = false;
    jest.spyOn(Date, 'now').mockReturnValue(1_000_000 + Math.random() * 1e9);
  });
  afterEach(() => jest.restoreAllMocks());
  it('ref sfx/swipe có trong assetMap', () => {
    expect(SWIPE_SFX_REF).toBe('sfx/swipe');
    expect(audioMap[SWIPE_SFX_REF]).toBeDefined();
  });
  it('phát kênh sfx, volume thấp', () => {
    playFlipSfx();
    expect(mockPlay).toHaveBeenCalledWith('sfx/swipe', { channel: 'sfx', volume: SWIPE_SFX_VOLUME });
    expect(SWIPE_SFX_VOLUME).toBeLessThanOrEqual(0.5);
  });
  it('im khi giọng cô đang nói', () => {
    mockVoice = true;
    playFlipSfx();
    expect(mockPlay).not.toHaveBeenCalled();
  });
  it('giãn cách tối thiểu giữa hai tiếng', () => {
    const now = jest.spyOn(Date, 'now');
    now.mockReturnValue(5_000_000_000);
    playFlipSfx();
    now.mockReturnValue(5_000_000_000 + FLIP_SFX_MIN_GAP_MS - 1);
    playFlipSfx();
    expect(mockPlay).toHaveBeenCalledTimes(1);
    now.mockReturnValue(5_000_000_000 + FLIP_SFX_MIN_GAP_MS);
    playFlipSfx();
    expect(mockPlay).toHaveBeenCalledTimes(2);
  });
});
