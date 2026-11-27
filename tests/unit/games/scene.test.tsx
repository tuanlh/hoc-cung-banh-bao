jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn(), stopAll: jest.fn() } }));

import { content } from '../../../src/core/content';
import { bezier, dropIndex, MAX_SPEED_RATIO, nearestOnPolyline, peakSpeed, poseAt, snapIndex, spread, TAP_SLOP, type Motion } from '../../../src/games/engine/scene/motion';
import { BOB, catchLayout, FALL_MS } from '../../../src/games/catch-gift';
import { dotRing, dotSequence, DOT, DOT_GAP, MAX_DOTS } from '../../../src/games/connect-dots';
import { onRoad, roadsTo } from '../../../src/games/drive-path';
import { fishingLayout, SWIM } from '../../../src/games/fishing';
import { basketOf } from '../../../src/games/sort-baskets';
import { towerSequence } from '../../../src/games/stack-tower';

/** Bề ngang nhỏ nhất của màn ngang được hỗ trợ (dp). */
const SCREEN_W = 640;
const MOTIONS: [string, Motion][] = [
  ['hứng quà (vật to nhất)', { kind: 'descend', from: 140, durationMs: FALL_MS, ampY: 8, periodMs: 3600 }],
  ['cá bơi', { kind: 'swim', range: SWIM.range, ampY: SWIM.ampY, periodMs: SWIM.periodMs }],
  ['khám phá', { kind: 'bob', ampX: 6, ampY: 7, periodMs: 3200, tilt: 3 }],
  ['bụi cây', { kind: 'bob', ampY: 4, periodMs: 2800, tilt: 2 }],
];

describe('chuyển động không gây áp lực (constitution II)', () => {
  it.each(MOTIONS)('%s: chậm hơn 1/4 bề ngang màn mỗi giây', (_, m) => {
    expect(peakSpeed(m)).toBeLessThanOrEqual(SCREEN_W * MAX_SPEED_RATIO);
  });

  it('vật rơi dừng quanh chỗ đứng, không bao giờ rơi mất', () => {
    const m = MOTIONS[0][1];
    for (let t = FALL_MS; t < 60_000; t += 500) expect(Math.abs(poseAt(m, t).y)).toBeLessThanOrEqual(8);
  });

  it('đứng yên thì không dịch chuyển', () => {
    expect(poseAt({ kind: 'still' }, 1234)).toEqual({ x: 0, y: 0, rot: 0, flip: 1 });
  });
});

describe('toán sân chơi', () => {
  it('snapIndex: vùng gần nhất trong bán kính, ngoài bán kính thì -1', () => {
    const zones = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    expect(snapIndex({ x: 60, y: 0 }, zones, 80)).toBe(1);
    expect(snapIndex({ x: 400, y: 0 }, zones, 80)).toBe(-1);
  });

  it('spread chia đều theo bề ngang', () => {
    expect(spread(2, 0, 100, 5)).toEqual([{ x: 25, y: 5 }, { x: 75, y: 5 }]);
  });

  it('xe luôn bám đường', () => {
    const roads = roadsTo({ x: 0, y: 150 }, [{ x: 600, y: 40 }, { x: 600, y: 260 }]);
    expect(roads).toHaveLength(2);
    const p = onRoad({ x: 300, y: 500 }, roads);
    expect(Math.min(...roads.map((r) => nearestOnPolyline(p, r).dist))).toBeLessThan(1);
    const line = bezier({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 });
    expect(line[0]).toEqual({ x: 0, y: 0 });
    expect(line[line.length - 1]).toEqual({ x: 3, y: 0 });
  });
});

describe('dãy của nối điểm và xếp tháp', () => {
  const items = (...ids: string[]) => ids.map((id) => content.item(id));

  it('số: nối từ 1, đủ số chấm tối thiểu, không quá 8', () => {
    expect(dotSequence(items('number-1', 'number-2', 'number-3'), 5).map((i) => i.value)).toEqual([1, 2, 3, 4, 5]);
    expect(dotSequence(items('number-9', 'number-10'), 5)).toHaveLength(MAX_DOTS);
  });

  it('chữ: các chữ liên tiếp; chạm Z thì lùi lại', () => {
    expect(dotSequence(items('letter-g', 'letter-h', 'letter-i'), 5).map((i) => i.id)).toEqual(['letter-g', 'letter-h', 'letter-i', 'letter-j', 'letter-k']);
    expect(dotSequence(items('letter-y', 'letter-z'), 5).map((i) => i.id)).toEqual(['letter-v', 'letter-w', 'letter-x', 'letter-y', 'letter-z']);
  });

  // Sân chơi trên A22 (800×360dp trừ lề), màn thấp hơn, và emulator.
  it.each([[752, 316], [760, 300], [866, 367]])('vòng chấm %ix%i: khe ≥ 24dp, nằm trong sân', (w, h) => {
    for (let n = 3; n <= MAX_DOTS; n++) {
      const ring = dotRing(n, w, h);
      expect(ring).toHaveLength(n);
      for (const p of ring) {
        expect(p.x - DOT / 2).toBeGreaterThanOrEqual(0);
        expect(p.x + DOT / 2).toBeLessThanOrEqual(w);
        expect(p.y - DOT / 2).toBeGreaterThanOrEqual(0);
        expect(p.y + DOT / 2).toBeLessThanOrEqual(h);
      }
      ring.forEach((a, i) =>
        ring.slice(i + 1).forEach((b) => {
          const gap = Math.hypot(Math.max(0, Math.abs(a.x - b.x) - DOT), Math.max(0, Math.abs(a.y - b.y) - DOT));
          expect(gap).toBeGreaterThanOrEqual(DOT_GAP - 0.01);
        }),
      );
    }
  });

  it('kéo-thả: chạm hay nhích nhẹ không bao giờ tính là thả, dù vật đứng trong bán kính hút', () => {
    const home = { x: 300, y: 80 };
    const zone = [{ x: 300, y: 204 }]; // cách 124dp, bán kính 149 (tàu chở hàng trên A22)
    expect(dropIndex(home, home, zone, 149)).toBe(-1);
    expect(dropIndex(home, { x: 300, y: 80 + TAP_SLOP - 1 }, zone, 149)).toBe(-1);
    expect(dropIndex(home, { x: 300, y: 110 }, zone, 149)).toBe(-1); // mới đi 24% quãng đường
    expect(dropIndex(home, { x: 340, y: 60 }, zone, 149)).toBe(-1); // kéo ra xa đích
    expect(dropIndex(home, { x: 300, y: 130 }, zone, 149)).toBe(0);
    expect(dropIndex(home, zone[0], zone, 149)).toBe(0);
  });

  it('tháp xếp tăng dần, lấy đoạn cuối khi dài hơn số khối', () => {
    expect(towerSequence(items('number-10', 'number-8', 'number-7', 'number-9'), 3).map((i) => i.value)).toEqual([8, 9, 10]);
    expect(towerSequence(items('letter-v', 'letter-t', 'letter-u'), 4).map((i) => i.id)).toEqual(['letter-t', 'letter-u', 'letter-v']);
  });

  it('phân loại: mỗi mục thuộc đúng giỏ khai báo', () => {
    const baskets = [{ icon: 'ui/barn', itemIds: ['cow'] }, { icon: 'ui/house', itemIds: ['dog'] }];
    expect(basketOf(content.item('dog'), baskets)).toBe(1);
    expect(basketOf(content.item('cat'), baskets)).toBe(-1);
  });
});

describe('khoảng cách vùng chạm của game có vật chuyển động (constitution I: ≥ 96dp, cách ≥ 24dp)', () => {
  const STAGES = [[752, 316], [760, 300], [866, 367]];
  const CASES = STAGES.flatMap(([w, h]) => [2, 3].map((n) => [w, h, n]));

  it.each(CASES)('hứng quà %ix%i, %i quà: quà không đè giỏ, kể cả lúc nhấp nhô thấp nhất', (w, h, n) => {
    const { basket, size, spots, home } = catchLayout(w, h, n);
    expect(Math.min(size, basket)).toBeGreaterThanOrEqual(96);
    for (const p of spots) expect(home.y - basket / 2 - (p.y + size / 2 + BOB)).toBeGreaterThanOrEqual(24);
    for (let i = 1; i < n; i++) expect(spots[i].x - spots[i - 1].x - size).toBeGreaterThanOrEqual(24);
    expect(spots[0].y - size / 2).toBeGreaterThanOrEqual(0);
    expect(home.y + basket / 2).toBeLessThanOrEqual(h);
  });

  it.each(CASES)('câu cá %ix%i, %i con: cá, phao, xô đủ to, cách nhau và nằm trong sân', (w, h, n) => {
    const l = fishingLayout(w, h, n);
    expect(Math.min(l.fishSize, l.hookSize)).toBeGreaterThanOrEqual(96);
    // Hai con cạnh nhau có thể bơi ngược chiều vào nhau.
    for (let i = 1; i < n; i++) expect(l.fish[i].x - l.fish[i - 1].x - l.fishSize - 2 * SWIM.range).toBeGreaterThanOrEqual(24);
    expect(l.fish[0].x - l.fishSize / 2 - SWIM.range - (l.hook.x + l.hookSize / 2)).toBeGreaterThanOrEqual(24);
    l.fish.forEach((p, i) => {
      expect(p.y - l.fishSize / 2 - SWIM.ampY).toBeGreaterThanOrEqual(88);
      expect(p.y + l.fishSize / 2 + SWIM.ampY).toBeLessThanOrEqual(h);
      expect(p.x + l.fishSize / 2 + SWIM.range).toBeLessThanOrEqual(w);
      // Kéo phao tới con nào thì tính đúng con đó.
      expect(dropIndex(l.hook, p, l.fish, l.dropRadius)).toBe(i);
    });
    // Nhích nhẹ tại chỗ không bao giờ là câu.
    expect(dropIndex(l.hook, { x: l.hook.x + 30, y: l.hook.y }, l.fish, l.dropRadius)).toBe(-1);
    // Phao nằm dưới vùng nút điều hướng, còn thấy một đoạn dây câu; xô không đè phao.
    expect(l.hook.y - l.hookSize / 2).toBeGreaterThanOrEqual(88);
    expect(l.hook.y - l.hookSize / 2 - l.tip.y).toBeGreaterThanOrEqual(20);
    expect(l.hook.x - l.hookSize / 2 - (l.bucket.x + l.bucket.size / 2)).toBeGreaterThanOrEqual(0);
    expect(l.bucket.y + l.bucket.size / 2).toBeLessThanOrEqual(h);
    expect(l.dropDistance).toBeGreaterThan(0);
  });
});
