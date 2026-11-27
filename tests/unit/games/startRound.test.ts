import { clampStartRound } from '../../../src/games/engine/types';

describe('clampStartRound', () => {
  it('mặc định/không hợp lệ -> 0', () => {
    expect(clampStartRound(undefined, 3)).toBe(0);
    expect(clampStartRound(NaN, 3)).toBe(0);
    expect(clampStartRound(-2, 3)).toBe(0);
    expect(clampStartRound(2, 0)).toBe(0);
  });
  it('giữ nguyên trong khoảng và ép về vòng cuối', () => {
    expect(clampStartRound(1, 3)).toBe(1);
    expect(clampStartRound(2.9, 3)).toBe(2);
    expect(clampStartRound(9, 3)).toBe(2);
  });
});
