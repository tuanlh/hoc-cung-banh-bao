import { eligibility } from '../../../src/core/teacher-call/eligibility';

const D = 180_000;
describe('eligibility', () => {
  it('mời khi active/warning và còn ≥ duration + 60s', () => {
    expect(eligibility('active', D + 60_000, D, true)).toBe(true);
    expect(eligibility('warning', D + 120_000, D, true)).toBe(true);
  });
  it('không mời khi thiếu giờ', () => {
    expect(eligibility('active', D + 59_999, D, true)).toBe(false);
    expect(eligibility('warning', 0, D, true)).toBe(false);
  });
  it('không mời khi ending/locked', () => {
    for (const s of ['ending', 'locked'] as const) expect(eligibility(s, 10 * D, D, true)).toBe(false);
  });
  it('idle: mời nếu còn đủ giờ, không nếu thiếu', () => {
    expect(eligibility('idle', D + 60_000, D, true)).toBe(true);
    expect(eligibility('idle', D + 59_999, D, true)).toBe(false);
    expect(eligibility('idle', 0, D, true)).toBe(false);
  });
  it('không mời khi thiếu asset hoặc số không hợp lệ', () => {
    expect(eligibility('active', 10 * D, D, false)).toBe(false);
    expect(eligibility('active', NaN, D, true)).toBe(false);
  });
});
