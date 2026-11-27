import { choiceSizeFor, computeMetrics, fitRowSize, HUD_TOP, NAV_TOP, navCornerTop, SAFE_MIN } from '../../src/core/ui-kit/layout';
import { letterFontSize } from '../../src/core/ui-kit/ContentLabel';
import { fitDragSize } from '../../src/games/drag-match/layoutSize';

// Galaxy A22 4G landscape: 1600×720px ở ~2.0x → ~800×360dp
const A22 = computeMetrics(800, 360);

describe('layout cho Galaxy A22 (~800×360dp)', () => {
  it('lề tối thiểu khi không có inset; lấy inset khi lớn hơn (notch)', () => {
    expect(A22.margin).toEqual({ top: SAFE_MIN.vertical + HUD_TOP, bottom: SAFE_MIN.vertical, left: SAFE_MIN.horizontal, right: SAFE_MIN.horizontal });
    const notch = computeMetrics(800, 360, { top: 0, bottom: 0, left: 40, right: 0 });
    expect(notch.margin.left).toBe(40);
    expect(notch.contentWidth).toBe(800 - 40 - 24);
  });

  it('NavCorner: đặt ở NAV_TOP (cao hơn lề nội dung); có inset lớn hơn lề tối thiểu thì giữ inset', () => {
    expect(NAV_TOP).toBeLessThan(A22.margin.top);
    expect(navCornerTop(A22.margin)).toBe(NAV_TOP);
    expect(navCornerTop(computeMetrics(800, 360, { top: 32, bottom: 0, left: 0, right: 0 }).margin)).toBe(32);
  });

  it('ô chọn vừa chiều cao và rộng, không dưới 96dp', () => {
    const w = choiceSizeFor(A22);
    expect(w).toBeGreaterThanOrEqual(96);
    expect(Math.round(w * 1.15)).toBeLessThanOrEqual(A22.contentHeight);
    expect(3 * w + 4 * 24 + (2 * w) / 3).toBeLessThanOrEqual(A22.width); // 3 thẻ + 1/3 thẻ gợi ý mỗi bên
    expect((A22.width - (3 * w + 2 * 24)) / 2 - 24).toBeGreaterThanOrEqual(w / 3 - 1); // phần lẹm mỗi mép ≥ ~1/3 thẻ
  });

  it('hàng 6 vật vừa chiều rộng, không dưới 96dp', () => {
    const s = fitRowSize(A22, 6);
    expect(s).toBeGreaterThanOrEqual(96);
    expect(6 * s + 5 * 24).toBeLessThanOrEqual(A22.contentWidth);
  });

  it('chừa chỗ nhãn: vật + nhãn vừa chiều cao', () => {
    const label = Math.round(letterFontSize(A22.scale) * 1.15);
    const s = fitRowSize(A22, 4, 140, label + 8);
    expect(s + label + 8).toBeLessThanOrEqual(A22.contentHeight);
  });

  it('chữ cái co theo màn thấp nhưng ≥ 120sp; màn cao giữ 160sp', () => {
    expect(letterFontSize(A22.scale)).toBeGreaterThanOrEqual(120);
    expect(letterFontSize(1)).toBe(160);
  });

  it('kéo thả: hai hàng + khoảng cách vừa chiều cao', () => {
    const h = A22.contentHeight;
    const s = fitDragSize(h);
    expect(2 * s + 24).toBeLessThanOrEqual(h);
    expect(s).toBeGreaterThanOrEqual(96);
  });
});
