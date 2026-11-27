import type { LessonV2 } from '../../../src/core/content/schema';
import { loadContent } from '../../../tools/lib/content';
import { checkAntiRepeat } from '../../../tools/validate-content/antiRepeat';

const lesson = (id: string, types: string[]) => ({ id, games: types.map((gameType) => ({ gameType, params: {} })) }) as unknown as LessonV2;
const run = (...ls: LessonV2[]) => checkAntiRepeat([{ id: 't', lessons: ls.map((l) => l.id) }], ls);
const has = (errs: string[], code: string) => errs.some((e) => e.startsWith(code));

describe('luật chống trùng lặp (R-DUP)', () => {
  it('nội dung thật đạt cả 5 luật', () => {
    const c = loadContent();
    expect(checkAntiRepeat(c.topics, c.lessonsV2)).toEqual([]);
  });

  it('R-DUP-1: hai bài cùng chủ đề trùng bộ ba', () => {
    expect(has(run(lesson('a', ['video', 'find-it', 'jigsaw']), lesson('b', ['peekaboo', 'fishing', 'count']), lesson('c', ['video', 'find-it', 'jigsaw'])), 'R-DUP-1')).toBe(true);
  });

  it('R-DUP-2: hai bài liền kề trùng G2 hoặc G3', () => {
    expect(has(run(lesson('a', ['video', 'find-it', 'jigsaw']), lesson('b', ['peekaboo', 'find-it', 'count'])), 'R-DUP-2')).toBe(true);
    expect(has(run(lesson('a', ['video', 'find-it', 'jigsaw']), lesson('b', ['peekaboo', 'fishing', 'jigsaw'])), 'R-DUP-2')).toBe(true);
  });

  it('R-DUP-3: một loại quá 2 lần ở G2/G3 của chủ đề ngắn', () => {
    const errs = run(lesson('a', ['video', 'find-it', 'jigsaw']), lesson('b', ['peekaboo', 'fishing', 'count']), lesson('c', ['video', 'find-it', 'drag-match']), lesson('d', ['peekaboo', 'mole-peek', 'count']), lesson('e', ['video', 'find-it', 'memory-match']));
    expect(has(errs, 'R-DUP-3')).toBe(true);
  });

  it('R-DUP-4 và R-DUP-5: một loại áp đảo, chủ đề quá ít loại', () => {
    const errs = run(lesson('a', ['video', 'find-it', 'jigsaw']));
    expect(has(errs, 'R-DUP-4')).toBe(true);
    expect(has(errs, 'R-DUP-5')).toBe(true);
  });
});
