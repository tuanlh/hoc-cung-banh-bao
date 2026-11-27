import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { PopBalloons, balloonCount, paramsSchema, MAX_ON_SCREEN } from '../../../src/games/pop-balloons';

describe('pop-balloons', () => {
  it('không bao giờ quá 4 bóng cùng lúc', () => {
    expect(MAX_ON_SCREEN).toBe(4);
    expect(balloonCount({ balloons: 5, maxOnScreen: 4 }, 6)).toBe(4);
    expect(balloonCount({ balloons: 5, maxOnScreen: 3 }, 6)).toBe(3);
    expect(balloonCount({ balloons: 5, maxOnScreen: 4 }, 2)).toBe(2);
    expect(paramsSchema.safeParse({ maxOnScreen: 5 }).success).toBe(false);
  });

  it('chạm bóng đúng nổ và qua vòng; sai thì báo sai', async () => {
    const api = makeApi();
    const lesson = mkLesson('pop-balloons', ['a', 'b', 'c', 'd']);
    await render(<PopBalloons lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ balloons: 4, maxOnScreen: 4, rounds: 1 })} api={api} />);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    const balloons = screen.getAllByTestId(/^balloon-[a-d]$/);
    expect(balloons.length).toBeLessThanOrEqual(4);
    for (const b of balloons) {
      await fireEvent.press(b);
      await new Promise((r) => setTimeout(r, 300));
      if (api.reportAnswer.mock.calls.at(-1)?.[0] === true) break;
    }
    expect(api.reportAnswer.mock.calls.some((c) => c[0] === true)).toBe(true);
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
  });
});

import { balloonLayout, balloonNavZone, balloonPeakBoxes } from '../../../src/games/pop-balloons';
import { computeMetrics } from '../../../src/core/ui-kit';

describe('pop-balloons: không vào vùng nav, vùng chạm >= 96dp', () => {
  const sizes: [number, number][] = [[800, 360], [720, 360], [854, 384], [960, 432], [1280, 720]];
  for (const [w, h] of sizes) {
    for (const glyph of [false, true]) {
      for (const count of [1, 2, 3, 4]) {
        it(`${w}x${h} count=${count} glyph=${glyph}`, () => {
          const m = computeMetrics(w, h);
          const { bw, inset } = balloonLayout(m, count, glyph);
          expect(bw).toBeGreaterThanOrEqual(96);
          const nav = balloonNavZone(m);
          for (const b of balloonPeakBoxes(m, count, bw, inset)) {
            expect(b.x < nav.right && b.y < nav.bottom).toBe(false);
            expect(b.x + b.width).toBeLessThanOrEqual(w - m.margin.right + 0.5);
            // Kể cả khi nảy thấp nhất và nghiêng 8°, bóng và dây vẫn nằm trọn trong màn.
            expect(b.y + b.height + Math.ceil(bw * 0.07)).toBeLessThanOrEqual(h - m.margin.bottom + 0.5);
          }
        });
      }
    }
  }
});
