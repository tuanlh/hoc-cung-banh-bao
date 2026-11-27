jest.mock('../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { computeMetrics } from '../../src/core/ui-kit/layout';
import { cardLayout, lobbyLayout, rectsIntersect, type LobbyRect } from '../../src/features/child-zone/lobby/geometry';
import { boardSize, JIGSAW_GAP } from '../../src/games/jigsaw';

const M = computeMetrics(800, 360);
const sepX = (a: LobbyRect, b: LobbyRect) => Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
const sepY = (a: LobbyRect, b: LobbyRect) => Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
const gapBetween = (a: LobbyRect, b: LobbyRect) => Math.max(sepX(a, b), sepY(a, b));

describe('hình học sảnh 800x360', () => {
  const L = lobbyLayout(M);
  test('thẻ >= 96dp, hàng thẻ nằm trong màn, lề ngang >= 24, đáy >= 16', () => {
    expect(L.w).toBeGreaterThanOrEqual(96);
    for (const c of L.cards) {
      expect(c.x).toBeGreaterThanOrEqual(24);
      expect(c.x + c.width).toBeLessThanOrEqual(800 - 24);
      expect(c.y + c.height).toBeLessThanOrEqual(360 - 16);
    }
  });
  test('nút phụ huynh (kể cả hitSlop 12) cách mọi thẻ chính và thẻ mờ >= 24dp', () => {
    for (const c of [...L.cards, L.peekLeft]) expect(gapBetween(L.parent, c)).toBeGreaterThanOrEqual(24);
    // thẻ mờ bên phải đối xứng bên trái về y, x lẹm mép phải
    const peekRight: LobbyRect = { ...L.cards[2], x: L.cards[2].x + L.w + 24 };
    expect(gapBetween(L.parent, peekRight)).toBeGreaterThanOrEqual(24);
  });
  test('hàng thẻ chừa lề hai bên >= 72dp cho thẻ ló và mũi tên chuyển trang', () => {
    expect(L.cards[0].x).toBeGreaterThanOrEqual(72);
    expect(800 - (L.cards[2].x + L.cards[2].width)).toBeGreaterThanOrEqual(72);
  });
  test('cúp không đè icon trong thẻ', () => {
    const cl = cardLayout(L.w);
    expect(rectsIntersect(cl.trophy, cl.icon)).toBe(false);
    expect(cl.icon.y + cl.icon.height).toBeLessThanOrEqual(cl.h);
    expect(cl.icon.x).toBeGreaterThanOrEqual(0);
  });
});

describe('jigsaw', () => {
  test('khoảng khung-khay >= 36 để vòng gợi ý (pad 12) cách khung nét đứt >= 24', () => {
    expect(JIGSAW_GAP - 12).toBeGreaterThanOrEqual(24);
    expect(boardSize(M.contentWidth, M.contentHeight, 132) * 2 + JIGSAW_GAP + 132).toBeLessThanOrEqual(M.contentWidth);
  });
});
