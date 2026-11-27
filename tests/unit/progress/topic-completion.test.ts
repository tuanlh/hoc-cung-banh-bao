import { isTopicCompleted } from '../../../src/core/progress';

describe('isTopicCompleted', () => {
  const topic = { lessons: ['a', 'b', 'c'] };
  const done = { bestStars: 3 };
  it('xong khi mọi bài (gồm review) bestStars === 3', () => {
    expect(isTopicCompleted(topic, { a: done, b: done, c: done })).toBe(true);
  });
  it('thiếu 1 bài hoặc bestStars < 3 thì chưa xong', () => {
    expect(isTopicCompleted(topic, { a: done, b: done })).toBe(false);
    expect(isTopicCompleted(topic, { a: done, b: done, c: { bestStars: 2 } })).toBe(false);
  });
  it('chủ đề không có bài thì không tính là xong', () => {
    expect(isTopicCompleted({ lessons: [] }, {})).toBe(false);
  });
});
