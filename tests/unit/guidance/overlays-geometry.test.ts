import { arrowPlacement, highlightFrame } from '../../../src/core/guidance/overlays';

const S = { width: 800, height: 360 };

describe('hình học overlay gợi ý', () => {
  it('vòng sáng kẹp trong màn khi thẻ sát mép phải', () => {
    const f = highlightFrame({ x: 650, y: 30, width: 150, height: 150 }, 12, S);
    expect(f.left + f.width).toBeLessThanOrEqual(S.width);
    expect(f.left).toBeGreaterThanOrEqual(0);
  });
  it('mũi tên lật xuống dưới khi không đủ chỗ phía trên', () => {
    const p = arrowPlacement({ x: 621, y: 16, width: 150, height: 150 }, 96, S);
    expect(p.flip).toBe(true);
    expect(p.top).toBeGreaterThanOrEqual(166);
  });
  it('mũi tên ở phía trên khi đủ chỗ', () => {
    const p = arrowPlacement({ x: 300, y: 200, width: 100, height: 100 }, 96, S);
    expect(p.flip).toBe(false);
    expect(p.top).toBeLessThan(200);
  });
});

it('mũi tên không đè cụm nút home/back ở góc trên trái', () => {
  const p = arrowPlacement({ x: 12, y: 100, width: 190, height: 170 }, 96, { width: 800, height: 360 });
  expect(p.flip).toBe(true);
});

describe('hint không lên dải sao / không sát đáy', () => {
  it('vòng sáng quanh đích rất cao: đỉnh >= 24, đáy <= H-16', () => {
    const f = highlightFrame({ x: 303, y: 90, width: 194, height: 240 }, 12, S);
    expect(f.top).toBeGreaterThanOrEqual(24);
    expect(f.top + f.height).toBeLessThanOrEqual(S.height - 16);
    const g = highlightFrame({ x: 303, y: 71, width: 194, height: 273 }, 12, S); // bóng nảy chạm đáy
    expect(g.top).toBeGreaterThanOrEqual(24);
    expect(g.top + g.height).toBeLessThanOrEqual(S.height - 16);
  });
  it('mũi tên: đỉnh >= 24, đáy mũi tên <= H-16', () => {
    for (const y of [0, 30, 60, 200, 300]) {
      const p = arrowPlacement({ x: 300, y, width: 100, height: 100 }, 96, S);
      expect(p.top).toBeGreaterThanOrEqual(24);
      expect(p.top + 48).toBeLessThanOrEqual(S.height - 16);
    }
  });
});

describe('mũi tên không đè vòng sáng, tâm khớp, tránh vùng cấm', () => {
  const inter = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const ringOf = (r: { x: number; y: number; width: number; height: number }) => {
    const f = highlightFrame(r, 12, S);
    return { x: f.left, y: f.top, width: f.width, height: f.height };
  };

  it('mọi vị trí đích (kể cả sát đáy/mép): mũi tên không giao vòng, trong [24, H-16]', () => {
    for (const size of [100, 150, 240]) {
      for (let x = 0; x <= S.width - size; x += 50) {
        for (let y = 0; y <= S.height - size; y += 20) {
          const r = { x, y, width: size, height: size };
          const p = arrowPlacement(r, 96, S);
          expect(p.box.y).toBeGreaterThanOrEqual(24);
          expect(p.box.y + p.box.height).toBeLessThanOrEqual(S.height - 16);
          if (size <= 150) expect(inter(p.box, ringOf(r))).toBe(false);
        }
      }
    }
  });
  it('đích sát đáy (mảnh jigsaw): đặt cạnh bên, xoay ngang', () => {
    const r = { x: 484, y: 47, width: 164, height: 276 };
    const p = arrowPlacement(r, 96, S);
    expect(Math.abs(p.rotate)).toBe(90);
    expect(inter(p.box, ringOf(r))).toBe(false);
  });
  it('tâm mũi tên (đặt trên/dưới) trùng tâm đích', () => {
    const p = arrowPlacement({ x: 300, y: 200, width: 100, height: 100 }, 96, S);
    expect(p.box.x + p.box.width / 2).toBeCloseTo(350, 5);
  });
  it('tránh vùng avoid (các chấm): không giao vùng cấm', () => {
    const r = { x: 300, y: 130, width: 96, height: 96 };
    const base = arrowPlacement(r, 96, S);
    const avoid = [{ x: base.box.x - 5, y: base.box.y - 5, width: base.box.width + 10, height: base.box.height + 10 }];
    const p = arrowPlacement(r, 96, S, avoid);
    expect(inter(p.box, avoid[0])).toBe(false);
    expect(inter(p.box, ringOf(r))).toBe(false);
  });
});
