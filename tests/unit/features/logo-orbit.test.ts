import { BLOCK_H, BLOCK_W, HOLD, LOGO_FRAME, SLOTS, blockKeyframes, blockPose } from '../../../src/features/child-zone/splash/logoOrbit';

const PHASES = Array.from({ length: 721 }, (_, i) => i / 720);

describe('logo loading: quỹ đạo 3 khối', () => {
  it('khung đầu và khung cuối là đúng hình tháp của logo (lặp không giật, anim=off đứng yên đúng chỗ)', () => {
    for (const phase of [0, 1]) {
      SLOTS.forEach((slot, i) => {
        const p = blockPose(i, phase);
        expect(p.x).toBeCloseTo(slot.x, 3);
        expect(p.y).toBeCloseTo(slot.y, 3);
        expect(p.scale).toBeCloseTo(1, 3);
      });
    }
  });

  it('hết mỗi nhịp, mỗi khối sang chỗ kế tiếp theo chiều kim đồng hồ và nghỉ ở đó', () => {
    for (const step of [1, 2]) {
      for (const phase of [step / 3, (step + HOLD * 0.9) / 3]) {
        SLOTS.forEach((_, i) => {
          const p = blockPose(i, phase);
          expect(p.x).toBeCloseTo(SLOTS[(i + step) % 3]!.x, 3);
          expect(p.y).toBeCloseTo(SLOTS[(i + step) % 3]!.y, 3);
        });
      }
    }
  });

  it('không đè nhau (hộp chồng tối đa 2%, nằm trong góc bo) và không ra khỏi ô', () => {
    for (const phase of PHASES) {
      const poses = SLOTS.map((_, i) => blockPose(i, phase));
      poses.forEach((a, i) => {
        expect(Math.abs(a.x - LOGO_FRAME / 2) + (BLOCK_W / 2) * a.scale).toBeLessThan(LOGO_FRAME / 2 - 20);
        expect(Math.abs(a.y - LOGO_FRAME / 2) + (BLOCK_H / 2) * a.scale).toBeLessThan(LOGO_FRAME / 2 - 20);
        for (const b of poses.slice(i + 1)) {
          const gap = Math.max(Math.abs(a.x - b.x) / (BLOCK_W * a.scale), Math.abs(a.y - b.y) / (BLOCK_H * a.scale));
          expect(gap).toBeGreaterThanOrEqual(0.98);
        }
      });
    }
  });

  it('chuyển động liên tục: không có bước nhảy giữa hai khung hình liền nhau', () => {
    SLOTS.forEach((_, i) => {
      const k = blockKeyframes(i);
      expect(k.inputRange).toHaveLength(k.dx.length);
      for (let j = 1; j < k.dx.length; j++) {
        expect(Math.hypot(k.dx[j]! - k.dx[j - 1]!, k.dy[j]! - k.dy[j - 1]!)).toBeLessThan(40);
      }
    });
  });
});
