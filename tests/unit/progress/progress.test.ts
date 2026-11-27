jest.mock('../../../src/core/content', () => ({ content: { lesson: jest.fn(), orderedLessonIds: () => [] } }));
import { nextSuggested } from '../../../src/core/progress';

const rec = (id: string, bestStars: 0 | 1 | 2 | 3, at: string) => ({
  lessonId: id, gamesDone: [true, true, true] as [boolean, boolean, boolean], bestStars, updatedAt: at, completedCount: 1,
});
const done = (at: string, id = 'x') => rec(id, 3, at);

describe('nextSuggested', () => {
  const ids = ['l1', 'l2', 'l3'];
  it('bài đầu tiên chưa xong', () => {
    expect(nextSuggested(ids, { l1: done('2026-01-01T00:00:00Z', 'l1') })).toBe('l2');
    expect(nextSuggested(ids, {})).toBe('l1');
  });
  it('bỏ qua bài giữa chưa xong theo thứ tự', () => {
    expect(nextSuggested(ids, { l1: done('2026-01-01T00:00:00Z', 'l1'), l3: done('2026-01-02T00:00:00Z', 'l3') })).toBe('l2');
  });
  it('tất cả đã xong -> bài updatedAt cũ nhất', () => {
    expect(
      nextSuggested(ids, { l1: done('2026-01-03T00:00:00Z', 'l1'), l2: done('2026-01-01T00:00:00Z', 'l2'), l3: done('2026-01-02T00:00:00Z', 'l3') }),
    ).toBe('l2');
  });
  it('bài mới xong 1-2 game (bestStars < 3) vẫn chưa hoàn thành', () => {
    expect(nextSuggested(ids, { l1: done('2026-01-01T00:00:00Z', 'l1'), l2: rec('l2', 2, '2026-01-02T00:00:00Z') })).toBe('l2');
  });
  it('không có bài nào -> undefined', () => expect(nextSuggested([], {})).toBeUndefined());
});
