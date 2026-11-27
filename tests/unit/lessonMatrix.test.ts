import fs from 'node:fs';
import { loadContent } from '../../tools/lib/content';
import { buildMatrix, replaceBlock, RESEARCH } from '../../tools/build-content/lesson-matrix';

/** Ma trận 3 game của từng bài theo spec.md/R18 (FR-030, FR-032): đổi content hoặc spec mà không đổi bên kia → đỏ. */
const MATRIX: Record<string, string[]> = {
  hello: ['talk-scene>find-it>memory-match', 'talk-scene>mole-peek>jigsaw', 'explore-scene>feed-mascot>drive-path', 'talk-scene>fishing>memory-match', 'peekaboo>pop-balloons>jigsaw', 'find-it>drive-path>catch-gift'],
  animals: ['video>mole-peek>memory-match', 'explore-scene>shadow-match>jigsaw', 'peekaboo>fishing>drive-path', 'tap-to-hear>pop-balloons>train-load', 'find-it>catch-gift>sort-baskets'],
  'fruits-food': ['tap-to-hear>feed-mascot>train-load', 'explore-scene>find-it>jigsaw', 'peekaboo>catch-gift>memory-match', 'fishing>sort-baskets>drag-match'],
  'things-toys': ['explore-scene>shadow-match>drag-match', 'peekaboo>mole-peek>jigsaw', 'tap-to-hear>fishing>memory-match', 'find-it>drive-path>catch-gift'],
  numbers: ['video>pop-balloons>count', 'tap-to-hear>find-it>connect-dots', 'peekaboo>catch-gift>train-load', 'tap-to-hear>fishing>trace-letter', 'peekaboo>mole-peek>stack-tower', 'find-it>rhythm-drum>memory-match'],
  alphabet: ['video>pop-balloons>trace-letter', 'tap-to-hear>find-it>phonics-pair', 'peekaboo>fishing>connect-dots', 'tap-to-hear>mole-peek>trace-letter', 'peekaboo>catch-gift>memory-match', 'tap-to-hear>pop-balloons>phonics-pair', 'peekaboo>find-it>stack-tower', 'tap-to-hear>fishing>trace-letter', 'peekaboo>mole-peek>connect-dots', 'find-it>phonics-pair>memory-match'],
};

describe('ma trận 3 game (spec 003)', () => {
  const c = loadContent();
  const byId = new Map(c.lessonsV2.map((l) => [l.id, l]));

  it('không còn bài dạng cũ; 35 bài (29 thường + 6 review)', () => {
    expect(c.errors).toEqual([]);
    expect(c.lessons).toHaveLength(0);
    expect(c.lessonsV2.filter((l) => l.kind === 'lesson')).toHaveLength(29);
    expect(c.lessonsV2.filter((l) => l.kind === 'review')).toHaveLength(6);
  });

  for (const t of Object.keys(MATRIX)) {
    it(`${t}: đúng bộ ba game theo thứ tự bài, review ở cuối`, () => {
      const topic = c.topics.find((x) => x.id === t)!;
      const lessons = topic.lessons.map((id) => byId.get(id)!);
      expect(lessons.map((l) => l.games.map((g) => g.gameType).join('>'))).toEqual(MATRIX[t]);
      lessons.slice(0, -1).forEach((l, i) => expect(l.order).toBe(i + 1));
      const r = lessons[lessons.length - 1];
      expect(r.id).toBe(`${t}-review`);
      expect(r.kind).toBe('review');
    });
  }

  it('cả 24 loại game đều có trong nội dung', () => {
    expect(new Set(c.lessonsV2.flatMap((l) => l.games.map((g) => g.gameType))).size).toBe(24);
  });

  it('khối bảng trong research.md khớp content (như content:matrix --check)', () => {
    const doc = fs.readFileSync(RESEARCH, 'utf-8').replace(/\r\n/g, '\n');
    expect(replaceBlock(doc, buildMatrix())).toBe(doc);
  });
});
