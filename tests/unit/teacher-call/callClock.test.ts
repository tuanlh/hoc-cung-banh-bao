import { formatCallClock } from '../../../src/core/teacher-call/callClock';

describe('formatCallClock', () => {
  it('định dạng mm:ss', () => {
    expect(formatCallClock(0)).toBe('00:00');
    expect(formatCallClock(999)).toBe('00:00');
    expect(formatCallClock(61_500)).toBe('01:01');
    expect(formatCallClock(600_000)).toBe('10:00');
  });
  it('giá trị xấu → 00:00', () => {
    expect(formatCallClock(-5)).toBe('00:00');
    expect(formatCallClock(NaN)).toBe('00:00');
  });
});
