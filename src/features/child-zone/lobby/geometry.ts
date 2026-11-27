import { choiceSizeFor, type ScreenMetrics } from '../../../core/ui-kit/layout';
import { theme } from '../../../core/ui-kit/theme';

export interface LobbyRect { x: number; y: number; width: number; height: number }

/** Khoảng cách tối thiểu giữa thẻ và các nút (hiến pháp: >= 24dp). */
export const LOBBY_MIN_GAP = 24;
/** Lề mỗi bên chừa cho thẻ ló trang trước/sau và mũi tên chuyển trang. */
export const LOBBY_PEEK_MARGIN = 72;
export const TROPHY_TOP = 6;
export const TROPHY_RIGHT = 8;

const intersects = (a: LobbyRect, b: LobbyRect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
export const rectsIntersect = intersects;

/** Bố cục bên trong một thẻ chủ đề: dải đỉnh dành cho cúp, icon nằm dưới dải đó (không giao nhau). */
export function cardLayout(w: number) {
  const h = Math.round(w * 1.15);
  const trophy = Math.round(w * 0.26);
  const strip = TROPHY_TOP + trophy;
  const icon = Math.min(Math.round(w * 0.8), h - strip - 8);
  const iconTop = strip + Math.round((h - strip - 8 - icon) / 2);
  return {
    w,
    h,
    trophy: { x: w - TROPHY_RIGHT - trophy, y: TROPHY_TOP, width: trophy, height: trophy } as LobbyRect,
    icon: { x: Math.round((w - icon) / 2), y: iconTop, width: icon, height: icon } as LobbyRect,
  };
}

/**
 * Hình học sảnh (toạ độ theo màn hình): nút phụ huynh (kể cả hitSlop), vùng đặt hàng thẻ và 3 thẻ chính.
 * Hàng thẻ nằm dưới nút phụ huynh >= 24dp, hai bên chừa chỗ cho thẻ ló.
 */
export function lobbyLayout(metrics: ScreenMetrics) {
  const { width, height, margin, edge } = metrics;
  const slop = theme.aux.hitSlop;
  const parent: LobbyRect = {
    x: width - edge.right - theme.aux.parent - slop,
    y: edge.top - slop,
    width: theme.aux.parent + slop * 2,
    height: theme.aux.parent + slop * 2,
  };
  const gap = theme.touch.gap;
  const regionTop = Math.max(parent.y + parent.height + LOBBY_MIN_GAP, margin.top);
  const regionBottom = height - margin.bottom;
  const regionH = regionBottom - regionTop;
  // Hàng 3 thẻ chừa lề hai bên cho thẻ ló: 3w + 2gap <= W - 2(left + LOBBY_PEEK_MARGIN).
  const bySides = Math.floor((width - 2 * (margin.left + LOBBY_PEEK_MARGIN) - 2 * gap) / 3);
  const byRegion = Math.floor(regionH / 1.15);
  const w = Math.max(theme.touch.min, Math.min(choiceSizeFor(metrics), bySides, byRegion));
  const h = Math.round(w * 1.15);
  const rowW = 3 * w + 2 * gap;
  const left = (width - rowW) / 2;
  const top = regionTop + (regionH - h) / 2;
  const cards: LobbyRect[] = [0, 1, 2].map((i) => ({ x: left + i * (w + gap), y: top, width: w, height: h }));
  const peekLeft: LobbyRect = { x: left - gap - w, y: top, width: w, height: h };
  return { w, h, parent, region: { top: regionTop, bottom: regionBottom }, cards, peekLeft };
}
