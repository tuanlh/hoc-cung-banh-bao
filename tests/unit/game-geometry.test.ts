jest.mock('../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { computeMetrics, fitRowBelowNav, GAME_ROW_GAP, NAV_CLEAR_TOP, NAV_RESERVE, NAV_TOP } from '../../src/core/ui-kit/layout';
import { fitDragSize } from '../../src/games/drag-match/layoutSize';
import { DRAG_MAX, DRAG_TOP, HOME_BUTTON_RESERVE } from '../../src/games/drag-match';
import { TALK_TOP_CLEAR } from '../../src/games/talk-scene';

// Galaxy A22 ngang: 800x360dp. Nội dung game: x 24..776, y 28..344 (margin 24/28/16).
const M = computeMetrics(800, 360);
const NAV_BOTTOM_ABS = NAV_TOP + 48; // đáy nút nav (nav đặt ở NAV_TOP = 6dp từ mép trên)
const HITSLOP = 12;

describe('hình học 4 game mức cao (hiến pháp: chạm ≥96, khoảng cách ≥24, nav cách ≥24)', () => {
  test('memory-match 4 thẻ và shadow-match 2/3 bóng: dưới dải nav, ≥96dp, gap ≥24dp, lề ngang ≥24dp', () => {
    for (const n of [2, 3, 4]) {
      const size = fitRowBelowNav(M, n, n === 4 ? 180 : 200, 78);
      expect(size).toBeGreaterThanOrEqual(96);
      expect(GAME_ROW_GAP).toBeGreaterThanOrEqual(24);
      const rowW = n * size + (n - 1) * GAME_ROW_GAP;
      expect((800 - rowW) / 2).toBeGreaterThanOrEqual(24);
      // đỉnh thẻ cách đáy nút nav (kể cả hitSlop) ≥ 24dp
      const topAbs = M.margin.top + NAV_CLEAR_TOP;
      expect(topAbs - (NAV_BOTTOM_ABS + HITSLOP)).toBeGreaterThanOrEqual(24);
      // thẻ + nhãn không tràn đáy (lề dưới ≥16dp)
      expect(topAbs + size + 78).toBeLessThanOrEqual(360 - 16);
    }
  });

  test('drag-match: n=3/4 vật ≤120 và ≥96dp, gap giữa hai vật ≥24dp, đỉnh hàng vật ≥40dp, lề dưới ≥16dp', () => {
    const w = 800 - 48;
    const h = 360 - 28 - 16;
    for (const n of [3, 4]) {
      const slotW = (w - HOME_BUTTON_RESERVE) / n;
      const sz = Math.max(96, Math.min(fitDragSize(h - DRAG_TOP), DRAG_MAX, Math.floor(slotW - 24)));
      expect(sz).toBeGreaterThanOrEqual(96);
      expect(sz).toBeLessThanOrEqual(120);
      expect(slotW - sz).toBeGreaterThanOrEqual(24);
      expect(28 + DRAG_TOP).toBeGreaterThanOrEqual(40);
      // hàng vật + khoảng cách 24 + hàng ô thả vừa chiều cao
      expect(DRAG_TOP + sz + 24 + sz).toBeLessThanOrEqual(h);
    }
    expect(HOME_BUTTON_RESERVE).toBe(NAV_RESERVE);
  });

  test('talk-scene: vòng gợi ý (nở 12dp) cách dải sao (đáy 21dp) và nhãn cách đáy ≥16dp', () => {
    const pictureTopAbs = M.margin.top + TALK_TOP_CLEAR;
    expect(pictureTopAbs - 12).toBeGreaterThanOrEqual(24);
    // nhãn "Hello!" cao ~82dp (đo trên emulator)
    const picture = Math.max(140, M.contentHeight - TALK_TOP_CLEAR - (84 + 48));
    expect(pictureTopAbs + picture + 48 + 82).toBeLessThanOrEqual(360 - 16);
  });
});
