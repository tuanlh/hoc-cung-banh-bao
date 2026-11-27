import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import type { PropCue } from '../../../src/core/teacher-call/schema';

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    View,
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

import {
  CallPropStage,
  PROP_CARD_HEIGHT,
  PROP_CARD_WIDTH,
  PROP_SAFE_BOTTOM_OFFSET,
  PROP_SAFE_LEFT,
} from '../../../src/features/teacher-call/CallPropStage';

const CUES: PropCue[] = [
  { id: 'c1', startMs: 1000, endMs: 4000, listenStartMs: 2500, image: 'fruits-food/apple', label: 'apple', kind: 'word' },
  { id: 'c2', startMs: 4500, endMs: 6500, image: 'alphabet/zebra', label: 'Z z', kind: 'letter' },
  { id: 'c3', startMs: 7000, endMs: 9000, image: 'numbers/3', label: '3', kind: 'number' },
];

describe('CallPropStage', () => {
  it('ẩn khi ngoài khoảng cue, hiện đúng ảnh & nhãn khi khớp positionMs', async () => {
    const { rerender } = await render(<CallPropStage topicId="fruits-food" propCues={CUES} positionMs={500} />);
    expect(screen.queryByTestId('call-prop-stage')).toBeNull();

    await rerender(<CallPropStage topicId="fruits-food" propCues={CUES} positionMs={1200} />);
    expect(screen.getByTestId('call-prop-stage')).toBeTruthy();
    expect(screen.getByTestId('call-prop-image')).toBeTruthy();
    expect(screen.getByText('apple')).toBeTruthy();
    expect(screen.queryByTestId('call-prop-listen-halo')).toBeNull();

    await rerender(<CallPropStage topicId="alphabet" propCues={CUES} positionMs={5000} />);
    expect(screen.getByText('Z z')).toBeTruthy();

    await rerender(<CallPropStage topicId="numbers" propCues={CUES} positionMs={7500} />);
    expect(screen.getByText('3')).toBeTruthy();
  });

  it('hiện quầng sáng vàng trong pha listenStartMs', async () => {
    await render(<CallPropStage topicId="fruits-food" propCues={CUES} positionMs={2600} />);
    expect(screen.getByTestId('call-prop-listen-halo')).toBeTruthy();
  });

  it('chạm vào đạo cụ tạo tia lấp lánh thị giác và không gắn accessibilityRole=button', async () => {
    await render(<CallPropStage topicId="fruits-food" propCues={CUES} positionMs={1500} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByTestId('call-prop-sparkles')).toBeNull();
    await fireEvent.press(screen.getByTestId('call-prop-tap'));
    expect(screen.getByTestId('call-prop-sparkles')).toBeTruthy();
  });

  it('đặt đúng vùng an toàn góc dưới-trái với insets.bottom', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 20, left: 0, right: 0 }}>
        <CallPropStage topicId="fruits-food" propCues={CUES} positionMs={1500} />
      </SafeAreaInsetsContext.Provider>,
    );
    expect(screen.getByTestId('call-prop-stage').props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ width: PROP_CARD_WIDTH, height: PROP_CARD_HEIGHT }),
        expect.objectContaining({ left: PROP_SAFE_LEFT, bottom: PROP_SAFE_BOTTOM_OFFSET + 20 }),
      ]),
    );
  });
});
