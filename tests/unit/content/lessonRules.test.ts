import {
  LearningItemSchema, LessonSchemaV2, validateLessonItems, validateTopicLessons, type LessonV2, type LearningItem,
} from '../../../src/core/content/schema';

const word = (id: string, over: object = {}): LearningItem => ({
  id, en: id, vi: id, kind: 'word', image: `x/${id}`, audioEn: `en/${id}`, style: 'realistic-soft', ...over,
} as LearningItem);
const phrase = (id: string, over: object = {}): LearningItem =>
  word(id, { kind: 'phrase', image: undefined, scene: `s/${id}`, ...over });
const num = (n: number): LearningItem => word(`number-${n}`, { kind: 'number', value: n });

const step = (gameType: string, params: object = {}, itemIds?: string[]) => ({ gameType, params, ...(itemIds ? { itemIds } : {}) });
const IDS = ['dog', 'cat', 'cow', 'pig'];
const lesson = (over: object = {}) => ({
  id: 'animals-pets', topicId: 'animals', order: 1, kind: 'lesson', itemIds: IDS,
  games: [step('tap-to-hear'), step('find-it'), step('memory-match')],
  script: { intro: { vi: 'Chào' }, outro: { vi: 'Giỏi' } }, reward: 'sticker-puppy', estimatedMinutes: 4, ...over,
});
const review = (over: object = {}) => lesson({
  id: 'animals-review', order: 2, kind: 'review',
  games: [step('find-it'), step('memory-match'), step('drag-match')],
  script: { intro: 'vi/review-intro', outro: { vi: 'Giỏi' } }, ...over,
});
const ok = (l: object) => LessonSchemaV2.safeParse(l).success;
const withGames = (...g: object[]) => lesson({ games: g });

describe('LessonSchemaV2 luật slot (a, b, c, e per-lesson)', () => {
  it('bài thường hợp lệ; thời lượng 4/6/12 đều pass', () => {
    for (const m of [4, 6, 12]) expect(ok(lesson({ estimatedMinutes: m }))).toBe(true);
  });
  it('thiếu game / 2 game trùng loại / sai nhóm slot', () => {
    expect(ok(lesson({ games: [step('tap-to-hear'), step('find-it')] }))).toBe(false);
    expect(ok(withGames(step('tap-to-hear'), step('find-it'), step('find-it')))).toBe(false);
    expect(ok(withGames(step('find-it'), step('shadow-match'), step('jigsaw')))).toBe(false); // G1 find-it
    expect(ok(withGames(step('tap-to-hear'), step('jigsaw'), step('memory-match')))).toBe(false); // G2 sai nhóm
    expect(ok(withGames(step('tap-to-hear'), step('find-it'), step('pop-balloons')))).toBe(false); // G3 sai nhóm
  });
  it('review dùng tập slot riêng', () => {
    expect(ok(review())).toBe(true);
    expect(ok(review({ games: [step('tap-to-hear'), step('memory-match'), step('drag-match')] }))).toBe(false);
    expect(ok(review({ games: [step('find-it'), step('shadow-match'), step('drag-match')] }))).toBe(false);
    expect(ok(review({ games: [step('find-it'), step('memory-match'), step('count')] }))).toBe(false);
    expect(ok(review({ topicId: 'numbers', id: 'numbers-review', games: [step('find-it'), step('memory-match'), step('count')] }))).toBe(false);
    expect(ok(review({ games: [step('find-it'), step('rhythm-drum'), step('memory-match')] }))).toBe(true);
    expect(ok(review({ games: [step('fishing'), step('sort-baskets'), step('drag-match')] }))).toBe(true);
    expect(ok(review({ id: 'animals-final' }))).toBe(false);
    expect(ok(review({ itemIds: ['dog', 'cat', 'cow'] }))).toBe(false); // < 4
  });
  it('step.itemIds ⊆ lesson.itemIds', () => {
    expect(ok(withGames(step('tap-to-hear', {}, ['dog', 'cat', 'cow']), step('find-it'), step('memory-match')))).toBe(true);
    expect(ok(withGames(step('tap-to-hear', {}, ['dog', 'cat', 'fish']), step('find-it'), step('memory-match')))).toBe(false);
  });
});

describe('ITEM_RULES theo step (d)', () => {
  const g1 = step('tap-to-hear');
  const withG2 = (s: object) => withGames(g1, s, step('memory-match'));
  const withG3 = (s: object) => withGames(g1, step('find-it'), s);
  it('số mục biên', () => {
    expect(ok(withGames(step('tap-to-hear', {}, ['dog', 'cat']), step('find-it'), step('memory-match')))).toBe(false); // 2 < 3
    expect(ok(withGames(g1, step('find-it', {}, ['dog']), step('memory-match')))).toBe(false); // 1 < 2
    expect(ok(withGames(g1, step('find-it', {}, ['dog', 'cat']), step('memory-match')))).toBe(true); // nới min 2
    expect(ok(withG3(step('drag-match', {}, ['dog', 'cat'])))).toBe(false);
    expect(ok(withG3(step('jigsaw', {}, ['dog'])))).toBe(true);
    expect(ok(withG2(step('feed-mascot', {}, ['dog'])))).toBe(false);
    expect(ok(lesson({ itemIds: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }))).toBe(false); // > 6 ngoài numbers
  });
  it('params tap-to-hear / find-it / pop-balloons / feed-mascot', () => {
    expect(ok(withGames(step('tap-to-hear', { perScene: 5 }), step('find-it'), step('memory-match')))).toBe(false);
    expect(ok(withGames(step('tap-to-hear', { perScene: 4 }), step('find-it'), step('memory-match')))).toBe(true);
    expect(ok(withG2(step('find-it', { choices: 4 })))).toBe(false);
    expect(ok(withG2(step('find-it', { choices: 3, rounds: 4 })))).toBe(true);
    expect(ok(withG2(step('find-it', { rounds: 5 })))).toBe(false);
    expect(ok(withG2(step('find-it', { choices: 3 }, ['dog', 'cat'])))).toBe(false); // choices > số mục
    expect(ok(withG2(step('pop-balloons', { balloons: 6 })))).toBe(false);
    expect(ok(withG2(step('pop-balloons', { balloons: 5, maxOnScreen: 5 })))).toBe(false);
    expect(ok(withG2(step('pop-balloons', { speed: 'fast' })))).toBe(false);
    expect(ok(withG2(step('pop-balloons', { balloons: 4, maxOnScreen: 4, rounds: 2, speed: 'slow' })))).toBe(true);
    expect(ok(withG2(step('feed-mascot', { rounds: 1 })))).toBe(false);
    expect(ok(withG2(step('feed-mascot', { rounds: 2, mode: 'give' })))).toBe(true);
    expect(ok(withG2(step('feed-mascot', { mode: 'throw' })))).toBe(false);
  });
  it('params memory-match / drag-match / jigsaw / trace-letter / count', () => {
    expect(ok(withG3(step('memory-match', { pairs: 3 })))).toBe(false);
    expect(ok(withG3(step('memory-match', { pairs: 2, rounds: 2 })))).toBe(true); // 4 mục → ⌈4/2⌉ = 2
    expect(ok(withG3(step('memory-match', { rounds: 3 })))).toBe(false); // > ⌈4/2⌉
    expect(ok(withG3(step('memory-match', { rounds: 2 }, ['dog', 'cat', 'cow'])))).toBe(true); // ⌈3/2⌉ = 2
    expect(ok(withG3(step('memory-match', { rounds: 2 }, ['dog', 'cat'])))).toBe(false); // ⌈2/2⌉ = 1
    expect(ok(withG3(step('drag-match', { target: 'basket', snapRadiusDp: 80 })))).toBe(true);
    expect(ok(withG3(step('drag-match', { snapRadiusDp: 79 })))).toBe(false);
    expect(ok(withG3(step('drag-match', { target: 'sky' })))).toBe(false);
    expect(ok(withG3(step('jigsaw', { pieces: 4 })))).toBe(false);
    expect(ok(withG3(step('jigsaw', { pieces: 3, rounds: 3 })))).toBe(true);
    expect(ok(withG3(step('trace-letter', { fallbackAfterWrong: 3 }, ['dog'])))).toBe(false);
    expect(ok(withG3(step('trace-letter', { rounds: 4 }, ['dog'])))).toBe(false);
    expect(ok(withG3(step('trace-letter', { rounds: 3, fallbackAfterWrong: 2 }, ['dog', 'cat', 'cow'])))).toBe(true);
    expect(ok(withG3(step('trace-letter', {}, IDS)))).toBe(false); // 4 > 3
    expect(ok(withG3(step('count', { to: 11 })))).toBe(false);
    expect(ok(withG3(step('count', { from: 2 })))).toBe(false);
  });
  it('count: numbers được 10 mục', () => {
    const ids = Array.from({ length: 10 }, (_, i) => `number-${i + 1}`);
    expect(ok(lesson({ topicId: 'numbers', itemIds: ids, games: [step('tap-to-hear', {}, ids.slice(0, 5)), step('find-it', {}, ids.slice(0, 4)), step('count', { to: 10, from: 1 })] }))).toBe(true);
  });
});

describe('validateLessonItems (kind / hình / dãy)', () => {
  const mk = (...games: object[]) => lesson({ games }) as unknown as LessonV2;
  const map = (items: LearningItem[]) => new Map(items.map((i) => [i.id, i]));
  const words = IDS.map((i) => word(i));

  it('lesson hợp lệ -> không lỗi', () => {
    expect(validateLessonItems(mk(step('tap-to-hear'), step('find-it'), step('memory-match')), map(words))).toEqual([]);
  });
  it('item không tồn tại', () => {
    expect(validateLessonItems(mk(step('tap-to-hear'), step('find-it'), step('memory-match')), map(words.slice(0, 3))).length).toBeGreaterThan(0);
  });
  it('shadow-match với phrase -> lỗi; feed-mascot give với phrase -> hợp lệ', () => {
    const items = map([word('dog'), word('cat'), phrase('hi')]);
    const sm = mk(step('tap-to-hear'), step('shadow-match', {}, ['dog', 'cat', 'hi']), step('memory-match'));
    expect(validateLessonItems({ ...sm, itemIds: ['dog', 'cat', 'hi'] }, items).some((e) => e.includes('shadow-match'))).toBe(true);
    const fm = (mode: string) => ({ ...mk(step('tap-to-hear'), step('feed-mascot', { mode }, ['dog', 'hi']), step('memory-match')), itemIds: ['dog', 'cat', 'hi'] });
    expect(validateLessonItems(fm('give'), items).filter((e) => e.includes('feed-mascot'))).toEqual([]);
    expect(validateLessonItems(fm('eat'), items).filter((e) => e.includes('feed-mascot')).length).toBe(1);
  });
  it('talk-scene chỉ phrase', () => {
    const l = { ...mk(step('talk-scene'), step('find-it'), step('memory-match')), topicId: 'hello' };
    expect(validateLessonItems(l, map(words)).some((e) => e.includes('talk-scene'))).toBe(true);
    const ph = ['a', 'b'].map((i) => phrase(i));
    const l2 = { ...mk(step('talk-scene'), step('find-it'), step('memory-match')), itemIds: ['a', 'b'] };
    expect(validateLessonItems(l2, map(ph)).filter((e) => e.includes('talk-scene'))).toEqual([]);
  });
  it('memory-match: mục scene (phrase) hợp lệ, mục không hình lỗi', () => {
    const l = { ...mk(step('tap-to-hear'), step('find-it'), step('memory-match')), itemIds: ['a', 'b'] };
    expect(validateLessonItems(l, map([phrase('a'), phrase('b')])).filter((e) => e.includes('memory-match'))).toEqual([]);
    const noImg = [word('a', { image: undefined }), word('b')];
    expect(validateLessonItems(l, map(noImg)).filter((e) => e.includes('memory-match')).length).toBe(1);
    expect(LearningItemSchema.safeParse(noImg[0]).success).toBe(false); // schema item cũng chặn
  });
  it('trace-letter: number-10 lỗi, 1–9 hợp lệ', () => {
    const l = (ids: string[]) => ({ ...mk(step('tap-to-hear'), step('find-it'), step('trace-letter', {}, ids)), itemIds: ['number-1', 'number-9', 'number-10'] });
    const items = map([num(1), num(9), num(10)]);
    expect(validateLessonItems(l(['number-1', 'number-9']), items).filter((e) => e.includes('trace-letter'))).toEqual([]);
    expect(validateLessonItems(l(['number-10']), items).filter((e) => e.includes('trace-letter')).length).toBeGreaterThan(0);
    const w = { ...mk(step('tap-to-hear'), step('find-it'), step('trace-letter', {}, ['dog'])) };
    expect(validateLessonItems(w, map(words)).some((e) => e.includes('trace-letter'))).toBe(true); // word không hợp lệ
  });
  it('count: dãy number-1..N và chỉ numbers', () => {
    const l = (ids: string[], p: object = {}) => ({ ...mk(step('tap-to-hear'), step('find-it'), step('count', p, ids)), itemIds: ['number-1', 'number-2', 'number-3', 'number-5'] });
    const items = map([1, 2, 3, 5].map(num));
    expect(validateLessonItems(l(['number-1', 'number-2', 'number-3'], { to: 3 }), items).filter((e) => e.includes('count'))).toEqual([]);
    expect(validateLessonItems(l(['number-1', 'number-2', 'number-5']), items).filter((e) => e.includes('count')).length).toBe(1);
    expect(validateLessonItems(l(['number-1', 'number-2', 'number-3'], { to: 5 }), items).filter((e) => e.includes('count')).length).toBe(1);
    expect(validateLessonItems(mk(step('tap-to-hear'), step('find-it'), step('count', {}, ['dog'])), map(words)).some((e) => e.includes('count'))).toBe(true);
  });
});

describe('validateTopicLessons (e, f)', () => {  const topic = { id: 'animals', lessons: ['animals-pets', 'animals-farm', 'animals-review'] };
  const L = (o: object) => lesson(o) as unknown as LessonV2;
  const a = L({ id: 'animals-pets', itemIds: ['dog', 'cat', 'cow'] });
  const b = L({ id: 'animals-farm', order: 2, itemIds: ['pig', 'hen', 'duck'] });
  const r = L(review({ order: 3, itemIds: ['dog', 'cat', 'pig', 'hen'] }));

  it('hợp lệ', () => expect(validateTopicLessons(topic, [a, b, r])).toEqual([]));
  it('2 review / chủ đề', () => {
    const b2 = L({ id: 'animals-farm', order: 2, kind: 'review', itemIds: ['pig', 'hen', 'duck', 'dog'] });
    expect(validateTopicLessons(topic, [a, b2, r]).length).toBeGreaterThan(0);
  });
  it('review không đứng cuối', () => {
    const t = { id: 'animals', lessons: ['animals-review', 'animals-pets'] };
    const r1 = L(review({ order: 1, itemIds: ['dog', 'cat', 'pig', 'hen'] }));
    const a2 = L({ id: 'animals-pets', order: 2, itemIds: ['dog', 'cat', 'cow', 'pig', 'hen'] });
    expect(validateTopicLessons(t, [r1, a2]).some((e) => e.includes('cuối'))).toBe(true);
  });
  it('itemIds review ngoài hợp bài thường', () => {
    const bad = L(review({ order: 3, itemIds: ['dog', 'cat', 'pig', 'fish'] }));
    expect(validateTopicLessons(topic, [a, b, bad]).some((e) => e.includes('fish'))).toBe(true);
  });
  it('G1 phải thống nhất theo chủ đề (hello = talk-scene)', () => {
    const b3 = L({ id: 'animals-farm', order: 2, itemIds: ['pig', 'hen', 'duck'], games: [step('talk-scene'), step('find-it'), step('memory-match')] });
    expect(validateTopicLessons(topic, [a, b3, r]).some((e) => e.includes('G1'))).toBe(true);
    const ht = { id: 'hello', lessons: ['hello-a', 'hello-review'] };
    const h = L({ id: 'hello-a', topicId: 'hello' });
    expect(validateTopicLessons(ht, [h, L(review({ id: 'hello-review', topicId: 'hello', order: 2, itemIds: IDS }))]).some((e) => e.includes('talk-scene'))).toBe(true);
  });
  it('G1 = video (clip chủ đề, itemIds riêng 1 mục) hợp lệ ở bài đầu chủ đề', () => {
    const vid = step('video', { src: 'video/animals-song', loop: false }, ['dog']);
    const a4 = L({ id: 'animals-pets', itemIds: ['dog', 'cat', 'cow'], games: [vid, step('find-it'), step('memory-match')] });
    expect(ok(a4)).toBe(true);
    expect(validateTopicLessons(topic, [a4, b, r])).toEqual([]);
  });
  it('video chỉ ở G1; thiếu itemIds riêng hoặc >1 mục thì lỗi', () => {
    const vid = (ids?: string[]) => step('video', { src: 'video/x' }, ids);
    expect(ok(withGames(step('tap-to-hear'), vid(['dog']), step('memory-match')))).toBe(false); // G2 video
    expect(ok(withGames(step('tap-to-hear'), step('find-it'), vid(['dog'])))).toBe(false); // G3 video
    expect(ok(withGames(vid(), step('find-it'), step('memory-match')))).toBe(false); // thiếu itemIds -> 4 mục
    expect(ok(withGames(vid(['dog', 'cat']), step('find-it'), step('memory-match')))).toBe(false); // 2 mục
    expect(ok(withGames(vid(['dog']), step('find-it'), step('memory-match')))).toBe(true);
  });
  it('order lệch vị trí', () => {
    const a3 = L({ id: 'animals-pets', order: 2, itemIds: ['dog', 'cat', 'cow'] });
    expect(validateTopicLessons(topic, [a3, b, r]).some((e) => e.includes('order'))).toBe(true);
  });
});

describe('regex chữ nội dung', () => {
  const base = word('dog');
  it('từ chối mèo và dấu nháy cong', () => {
    expect(LearningItemSchema.safeParse({ ...base, en: 'mèo' }).success).toBe(false);
    expect(LearningItemSchema.safeParse({ ...base, en: 'It’s a dog' }).success).toBe(false);
    expect(LearningItemSchema.safeParse({ ...base, en: "It's a dog" }).success).toBe(true);
  });
});
