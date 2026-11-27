import { createContent } from '../../../src/core/content';
import type { GeneratedContent, LessonDataV2 } from '../../../src/core/content/types';
import { loadContent, resolveLessonV2 } from '../../../tools/lib/content';
import { validate } from '../../../tools/validate-content';

/**
 * SC-010 / FR-028: thêm bài chỉ bằng dữ liệu JSON (1 item mới + 1 lesson mới dùng 3 loại game có sẵn),
 * không đụng src/, không đăng ký registry mới → qua schema + ITEM_RULES + validate-content + loader.
 */
describe('thêm bài bằng dữ liệu, không sửa code', () => {
  const base = loadContent();
  const newItem = {
    id: 'puppy', en: 'puppy', vi: 'chó con', kind: 'word', image: 'animals/dog', audioEn: 'en/dog', style: 'cute-cartoon',
  } as const;
  const newLesson = {
    id: 'animals-puppy', topicId: 'animals', order: 5, kind: 'lesson', itemIds: ['puppy', 'cat', 'fish'],
    games: [
      { gameType: 'tap-to-hear', params: { layout: 'scene', perScene: 3 } },
      { gameType: 'find-it', params: { choices: 3, rounds: 2 } },
      { gameType: 'memory-match', params: { pairs: 2, rounds: 2 } },
    ],
    script: { intro: 'vi/lesson-animals-pets-intro', outro: 'vi/lesson-animals-pets-outro' },
    reward: 'sticker-animals-pets', estimatedMinutes: 3,
  } as const;

  // Chèn bài mới trước ô review của chủ đề animals.
  const withFixture = () => {
    const topics = base.topics.map((t) => {
      if (t.id !== 'animals') return t;
      const ls = [...t.lessons];
      ls.splice(ls.length - 1, 0, newLesson.id);
      return { ...t, lessons: ls };
    });
    // Thứ tự bài là dữ liệu: ô review dời xuống một vị trí (vẫn chỉ sửa JSON).
    const lessonsV2 = base.lessonsV2.map((l) => (l.id === 'animals-review' ? { ...l, order: l.order + 1 } : l));
    return { ...base, topics, items: [...base.items, newItem as never], lessonsV2: [...lessonsV2, newLesson as never] };
  };

  it('qua schema + ITEM_RULES + content:validate (không có lỗi mới)', async () => {
    const before = await validate({ content: base });
    const after = await validate({ content: withFixture() });
    expect(after.errors.filter((e) => !before.errors.includes(e))).toEqual([]);
  });

  it('loader lesson(id) resolve đủ item/step cho bài mới', () => {
    const c = withFixture();
    const gen: GeneratedContent = {
      topics: c.topics as never,
      items: c.items,
      lessons: c.lessonsV2.map((l) => ({ ...resolveLessonV2(l), format: 'v2' }) as unknown as LessonDataV2),
      stickers: c.stickers,
    } as never;
    const api = createContent(gen);
    const l = api.lesson('animals-puppy');
    expect(l.games).toHaveLength(3);
    expect(l.games.map((g) => g.gameType)).toEqual(['tap-to-hear', 'find-it', 'memory-match']);
    expect(l.items.map((i) => i.id)).toEqual(['puppy', 'cat', 'fish']);
    expect(api.item('puppy').en).toBe('puppy');
  });

  it('fixture sai (find-it chỉ 1 mục trong step) vẫn bị bắt → luật còn hiệu lực', async () => {
    const c = withFixture();
    const bad = { ...newLesson, id: 'animals-bad', games: [newLesson.games[0], { gameType: 'find-it', params: {}, itemIds: ['cat'] }, newLesson.games[2]] };
    const r = await validate({ content: { ...c, lessonsV2: [...c.lessonsV2, bad as never] } });
    expect(r.errors.some((e) => e.includes('animals-bad'))).toBe(true);
  });
});
