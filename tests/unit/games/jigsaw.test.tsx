import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { Jigsaw, paramsSchema, pieceRects, boardSize, dist, EASE_AFTER_WRONG, MIN_PIECE_DP } from '../../../src/games/jigsaw';

describe('jigsaw', () => {
  it('pieceRects: 2 hoặc 3 mảnh phủ kín ảnh, không chồng', () => {
    for (const n of [2, 3] as const) {
      const rs = pieceRects(n);
      expect(rs).toHaveLength(n);
      expect(rs.reduce((s, r) => s + r.w * r.h, 0)).toBeCloseTo(1);
    }
  });

  it('mảnh nhỏ nhất ≥ 140dp ở màn thấp (360dp cao)', () => {
    const S = boardSize(800, 328);
    expect(S / 2).toBeGreaterThanOrEqual(MIN_PIECE_DP);
  });

  it('schema: pieces 2|3, rounds 1–3, snap ≥ 80dp', () => {
    expect(paramsSchema.safeParse({ pieces: 4 }).success).toBe(false);
    expect(paramsSchema.safeParse({ rounds: 4 }).success).toBe(false);
    expect(paramsSchema.safeParse({ snapRadiusDp: 50 }).success).toBe(false);
    expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  describe('không tự ghép hộ', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const offsets = () =>
      [0, 1].map((i) => {
        const tf = (StyleSheet.flatten(screen.getByTestId(`piece-${i}`).props.style).transform ?? []) as Record<string, number>[];
        return { x: Number(tf.find((t) => 'translateX' in t)?.translateX ?? 0), y: Number(tf.find((t) => 'translateY' in t)?.translateY ?? 0) };
      });

    it('để yên 10 phút: không mảnh nào tự di chuyển, không báo đúng, không hoàn thành', async () => {
      const api = makeApi();
      const lesson = mkLesson('jigsaw', ['a']);
      await render(<Jigsaw lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ pieces: 2, rounds: 1 })} api={api} />);
      await act(async () => { jest.advanceTimersByTime(10 * 60_000); });
      expect(offsets()).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }]);
      expect(screen.getByTestId('jigsaw-ghost')).toBeTruthy();
      expect(screen.queryByTestId('jigsaw-slot-hint')).toBeNull();
      expect(api.reportAnswer).not.toHaveBeenCalled();
      expect(api.sayItem).not.toHaveBeenCalled();
      expect(api.complete).not.toHaveBeenCalled();
    });

    it('ngưỡng nới vùng hút là 2 lần thả sai', () => {
      expect(EASE_AFTER_WRONG).toBe(2);
    });
  });
});
