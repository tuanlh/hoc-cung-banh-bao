import { choiceSizeFor, computeMetrics, NAV_BUTTON_GAP, NAV_TOP } from '../../src/core/ui-kit/layout';
import { theme } from '../../src/core/ui-kit/theme';

// Galaxy A22 ngang 800x360dp (profile QA 'a22'). Hình học bản đồ chủ đề: hàng 3 thẻ căn giữa toàn màn (PagedChoices),
// mỗi ô = thẻ tròn d + gap 8 + hàng sao 36. Đo khoảng cách NavCorner với thẻ bài gần nhất theo số liệu, không đoán.
const M = computeMetrics(800, 360);
const d = choiceSizeFor(M, 240);
const cellH = d + 8 + 36;
const cardTop = (360 - cellH) / 2;
const GAP = theme.touch.gap;
const rowLeft = (800 - (3 * d + 2 * GAP)) / 2;
const R = 24; // bán kính nút nav 48dp
const HIT = theme.aux.hitSlop;

const cards = [
  { name: 'thẻ 1', cx: rowLeft + d / 2 },
  { name: 'thẻ lẹm trái (trang trước)', cx: rowLeft - GAP - d / 2 },
];

function navButtons(top: number) {
  return [
    { name: 'home', left: M.margin.left, top },
    { name: 'back', left: M.margin.left + 48 + NAV_BUTTON_GAP, top },
  ];
}
const distToRect = (px: number, py: number, r: { left: number; top: number; w: number; h: number }) => {
  const dx = Math.max(r.left - px, 0, px - (r.left + r.w));
  const dy = Math.max(r.top - py, 0, py - (r.top + r.h));
  return Math.hypot(dx, dy);
};
/** Khoảng cách viền nút (tròn) - viền thẻ (tròn) và khoảng hở vùng chạm (kể cả hitSlop) - viền thẻ. */
function gaps(top: number) {
  const out: { who: string; visible: number; hit: number }[] = [];
  for (const c of cards) {
    for (const b of navButtons(top)) {
      const visible = Math.hypot(c.cx - (b.left + R), cardTop + d / 2 - (b.top + R)) - R - d / 2;
      const hit = distToRect(c.cx, cardTop + d / 2, { left: b.left - HIT, top: b.top - HIT, w: 48 + 2 * HIT, h: 48 + 2 * HIT }) - d / 2;
      out.push({ who: `${b.name}/${c.name}`, visible, hit });
    }
  }
  return out;
}

describe('NavCorner không chạm thẻ bài ở bản đồ chủ đề (A22 800x360)', () => {
  it('cỡ thẻ d = 189 (số liệu tham chiếu)', () => {
    expect(d).toBe(189);
    expect(cardTop).toBeCloseTo(63.5, 1);
  });

  it('vị trí MỚI (NAV_TOP): viền nút cách viền thẻ gần nhất ≥ 24dp và vùng chạm (hitSlop) không chồng thẻ', () => {
    for (const g of gaps(NAV_TOP)) {
      expect(g.visible).toBeGreaterThanOrEqual(24);
      expect(g.hit).toBeGreaterThan(0);
    }
  });

  it('vị trí CŨ (top 28): có nút cách thẻ < 24dp (nguyên nhân lỗi; gap Home-Back nay 12dp nên Back xa thẻ hơn trước)', () => {
    const all = gaps(28);
    expect(Math.min(...all.map((x) => x.visible))).toBeLessThan(24);
  });

  it('nút vẫn ≥ 48dp, hitSlop 12 và nằm trong màn (đỉnh ≥ 0)', () => {
    expect(theme.aux.home).toBeGreaterThanOrEqual(48);
    expect(theme.aux.hitSlop).toBe(12);
    expect(NAV_TOP).toBeGreaterThanOrEqual(0);
  });
});
