import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { makeApi, mkLesson, mkItem } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { TraceLetter, paramsSchema, glyphKey, glyphStrokes, traceLetterGame } from '../../../src/games/trace-letter';
import {
  advanceProgress,
  isStrokeComplete,
  pointAt,
  polylineLength,
  projectOnPolyline,
  startGesture,
  SWIPE_TOLERANCE_DP,
} from '../../../src/games/trace-letter/geometry';

const num = (n: number) => mkItem(`number-${n}`, { kind: 'number', value: n, en: String(n) });

let clock = 2;
const touch = (x: number, y: number, active = true) => {
  clock += 1; // PanResponder bỏ qua sự kiện move có cùng mốc thời gian
  const bank = [{ touchActive: active, startPageX: x, startPageY: y, startTimeStamp: 1, currentPageX: x, currentPageY: y, currentTimeStamp: clock, previousPageX: x, previousPageY: y, previousTimeStamp: clock - 1 }];
  const pt = { identifier: 0, pageX: x, pageY: y, locationX: x, locationY: y, timestamp: clock };
  const touchHistory = { indexOfSingleActiveTouch: active ? 0 : -1, mostRecentTimeStamp: clock, numberActiveTouches: active ? 1 : 0, touchBank: bank };
  return {
    touchHistory,
    nativeEvent: {
      locationX: x, locationY: y, pageX: x, pageY: y, identifier: 0, timestamp: clock, touches: active ? [pt] : [], changedTouches: [pt],
      touchHistory: { indexOfSingleActiveTouch: active ? 0 : -1, mostRecentTimeStamp: clock, numberActiveTouches: active ? 1 : 0, touchBank: bank },
    },
  };
};

const LINE = [{ x: 0, y: 0 }, { x: 200, y: 0 }];

describe('trace-letter: hình học vuốt', () => {
  it('polylineLength / pointAt', () => {
    expect(polylineLength(LINE)).toBe(200);
    expect(pointAt(LINE, 50)).toEqual({ x: 50, y: 0 });
    expect(pointAt(LINE, 999)).toEqual({ x: 200, y: 0 });
  });

  it('projectOnPolyline: độ dài cung + khoảng cách; cửa sổ chặn đoạn khác', () => {
    expect(projectOnPolyline(LINE, { x: 80, y: 30 })).toEqual({ s: 80, dist: 30 });
    const U = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 10 }, { x: 0, y: 10 }];
    // điểm gần cả hai đoạn song song; cửa sổ phần đầu chỉ cho chiếu lên đoạn đầu
    const near = projectOnPolyline(U, { x: 50, y: 9 }, 0, 100)!;
    expect(near.s).toBe(50);
  });

  it('advanceProgress: tăng khi trong dung sai, ngoài dung sai thì giữ nguyên', () => {
    expect(advanceProgress(LINE, 0, { x: 40, y: 0 })).toBe(40);
    expect(advanceProgress(LINE, 0, { x: 40, y: SWIPE_TOLERANCE_DP - 1 })).toBe(40);
    expect(advanceProgress(LINE, 40, { x: 80, y: SWIPE_TOLERANCE_DP + 20 })).toBe(40);
  });

  it('advanceProgress: không nhảy cóc, không lùi', () => {
    expect(advanceProgress(LINE, 0, { x: 190, y: 0 })).toBe(0);
    expect(advanceProgress(LINE, 100, { x: 30, y: 0 })).toBe(100);
    expect(advanceProgress(LINE, 100, { x: 150, y: 0 })).toBe(150);
  });

  it('startGesture: tiếp tục từ chỗ dừng hoặc làm lại từ đầu nét; chạm xa thì không tính', () => {
    expect(startGesture(LINE, 100, { x: 110, y: 10 })).toBe(100);
    expect(startGesture(LINE, 100, { x: 5, y: 5 })).toBe(0);
    expect(startGesture(LINE, 100, { x: 190, y: 0 })).toBeUndefined();
  });

  it('isStrokeComplete: ngưỡng ~90%', () => {
    expect(isStrokeComplete(LINE, 179)).toBe(false);
    expect(isStrokeComplete(LINE, 181)).toBe(true);
  });
});

describe('trace-letter', () => {
  it('glyphKey: chữ cái → hoa, số 1–9 → chữ số, số 10 → không có nét', () => {
    expect(glyphKey(mkItem('letter-a', { kind: 'letter', letter: 'a' }))).toBe('A');
    expect(glyphKey(num(7))).toBe('7');
    expect(glyphKey(num(10))).toBeUndefined();
    expect(glyphKey(mkItem('apple'))).toBeUndefined();
  });

  it('glyphStrokes: A có 3 nét', () => {
    expect(glyphStrokes('A')).toHaveLength(3);
  });

  it('itemRules.validate: từ chối số 10', () => {
    expect(traceLetterGame.itemRules.validate!([num(10)], { rounds: 1, fallbackAfterWrong: 2 })).toHaveLength(1);
    expect(traceLetterGame.itemRules.validate!([num(3)], { rounds: 1, fallbackAfterWrong: 2 })).toHaveLength(0);
  });

  const setup = async (n: number) => {
    const api = makeApi();
    const lesson = mkLesson('trace-letter', [`number-${n}`], {}, { kind: 'number', value: n });
    lesson.items = [num(n)];
    const step = { gameType: 'trace-letter', params: {}, items: lesson.items } as never;
    await render(<TraceLetter lesson={lesson} step={step} params={paramsSchema.parse({ rounds: 1 })} api={api} />);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    return { api, board: screen.getByTestId('trace-board') };
  };

  /** Vuốt dọc nét `st` (toạ độ 0–1, bảng S) từng bước ~15dp. */
  const swipe = async (board: unknown, st: { x: number; y: number }[], S: number, upTo = 1) => {
    const pts = st.map((p) => ({ x: p.x * S, y: p.y * S }));
    const L = polylineLength(pts);
    await fireEvent(board as never, 'responderGrant', touch(pts[0].x, pts[0].y));
    for (let s = 0; s <= L * upTo; s += 15) {
      const p = pointAt(pts, s);
      await fireEvent(board as never, 'responderMove', touch(p.x, p.y));
    }
    const e = pointAt(pts, L * upTo);
    await fireEvent(board as never, 'responderMove', touch(e.x, e.y));
    await fireEvent(board as never, 'responderRelease', touch(e.x, e.y, false));
  };

  it('chạm xa/không vuốt đúng nét: không hoàn thành, không báo sai', async () => {
    const { api, board } = await setup(1);
    await fireEvent(board, 'responderGrant', touch(-500, -500));
    await fireEvent(board, 'responderMove', touch(-400, -400));
    await fireEvent(board, 'responderRelease', touch(-400, -400, false));
    expect(api.reportAnswer).not.toHaveBeenCalled();
    expect(api.complete).not.toHaveBeenCalled();
  });

  it('vuốt hết các nét của chữ → hoàn thành lượt (kể cả nhấc tay giữa chừng rồi vuốt tiếp)', async () => {
    const { api, board } = await setup(1);
    const strokes = glyphStrokes('1');
    const size = (StyleSheet.flatten(board.props.style) as { width: number }).width;
    // nhấc tay giữa chừng ở nét đầu rồi vuốt lại từ đầu nét
    await swipe(board, strokes[0], size, 0.4);
    expect(api.complete).not.toHaveBeenCalled();
    for (const st of strokes) await swipe(board, st, size);
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
    expect(api.reportAnswer).toHaveBeenCalledWith(true, expect.anything());
    expect(api.reportAnswer).not.toHaveBeenCalledWith(false);
  });
});
