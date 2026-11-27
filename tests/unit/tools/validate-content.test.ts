import { validate, estimateGameSeconds } from '../../../tools/validate-content';
import type { RawContent } from '../../../tools/lib/content';

const mkItem = (id: string, extra: object = {}) => ({
  id, en: id, vi: id, kind: 'word', image: `x/${id}`, audioEn: `en/${id}`, style: 'cute-cartoon', ...extra,
});
const step = (gameType: string, extra: object = {}) => ({ gameType, params: {}, ...extra });
const ids = ['a', 'b', 'c', 'd'];
const lesson = (over: object = {}) => ({
  id: 'animals-pets', topicId: 'animals', order: 1, kind: 'lesson', itemIds: ids,
  games: [step('tap-to-hear'), step('find-it'), step('memory-match')],
  script: { intro: { vi: 'Chào' }, outro: { vi: 'Giỏi' } }, reward: 'st', estimatedMinutes: 4, ...over,
});
const review = (over: object = {}) => ({
  id: 'animals-review', topicId: 'animals', order: 2, kind: 'review', itemIds: ids,
  games: [step('find-it'), step('memory-match'), step('drag-match')],
  script: { intro: 'vi/review-intro', outro: { vi: 'Giỏi' } }, reward: 'st', estimatedMinutes: 3, ...over,
});
const content = (lessonsV2: object[], legacy: object[] = []): RawContent => ({
  topics: [{ id: 'animals', order: 1, icon: 'a/b', color: '#ffffff', introVoice: { vi: 'x' }, nameVoiceEn: 'en/t', lessons: lessonsV2.map((l) => (l as { id: string }).id).concat(legacy.map((l) => (l as { id: string }).id)) }],
  items: ids.map((i) => mkItem(i)),
  lessons: legacy, lessonsV2, stickers: [{ id: 'st', itemId: 'a', lessonId: 'animals-pets', image: 'x/a' }],
  sharedVoice: [], errors: [],
} as unknown as RawContent);

const run = async (c: RawContent, strictV2 = false) => {
  const r = await validate({ content: c, checkQuality: false, strictV2 });
  const noise = /chưa có audio|thiếu file|placeholder|audio .* cũ/;
  return { errors: r.errors.filter((e) => !noise.test(e)), warnings: r.warnings.filter((e) => !noise.test(e)) };
};

describe('validate-content V2', () => {
  it('bài V2 hợp lệ → không lỗi', async () => {
    expect((await run(content([lesson(), review()]))).errors).toEqual([]);
  });
  it('vi phạm slot → lỗi', async () => {
    const r = await run(content([lesson({ games: [step('find-it'), step('tap-to-hear'), step('memory-match')] }), review()]));
    expect(r.errors.join('\n')).toMatch(/G1 không được là find-it/);
  });
  it('step.itemIds ngoài bài → lỗi', async () => {
    const r = await run(content([lesson({ games: [step('tap-to-hear'), step('find-it', { itemIds: ['a', 'zzz'] }), step('memory-match')] }), review()]));
    expect(r.errors.join('\n')).toMatch(/ngoài lesson.itemIds/);
  });
  it('review sai → lỗi', async () => {
    const r = await run(content([lesson(), review({ games: [step('find-it'), step('memory-match'), step('count')] })]));
    expect(r.errors.join('\n')).toMatch(/review G3/);
  });
  it('estimatedMinutes 12 → chỉ warning; 4 và 6 → không warning', async () => {
    const hi = await run(content([lesson({ estimatedMinutes: 12 }), review()]));
    expect(hi.errors).toEqual([]);
    expect(hi.warnings.join('\n')).toMatch(/estimatedMinutes 12/);
    for (const m of [4, 6]) {
      const r = await run(content([lesson({ estimatedMinutes: m }), review()]));
      expect(r.warnings.join('\n')).not.toMatch(/estimatedMinutes/);
    }
  });
  it('mục không game nào dùng → warning', async () => {
    const r = await run(content([lesson({ games: [step('tap-to-hear', { itemIds: ['a', 'b', 'c'] }), step('find-it', { itemIds: ['a', 'b', 'c'] }), step('memory-match', { itemIds: ['a', 'b', 'c'] })] }), review()]));
    expect(r.warnings.join('\n')).toMatch(/mục d không game nào dùng/);
  });
  it('game vượt 90s → warning, không lỗi', async () => {
    expect(estimateGameSeconds(step('find-it', { params: { rounds: 4 } }) as never)).toBe(60);
    expect(estimateGameSeconds(step('memory-match', { params: { rounds: 3 } }) as never)).toBe(105);
    const r = await run(content([lesson({ games: [step('tap-to-hear'), step('find-it'), step('memory-match', { params: { rounds: 3 } })] }), review()]));
    expect(r.warnings.join('\n')).toMatch(/ước tính 105s/);
  });
  it('G1 video hợp lệ về cấu trúc; thiếu file video → lỗi rõ; không video → không lỗi video', async () => {
    const vid = step('video', { params: { src: 'video/khong-co', loop: false }, itemIds: ['a'] });
    const c = content([lesson({ games: [vid, step('find-it'), step('memory-match')] }), review()]);
    const r = await validate({ content: c, checkQuality: false });
    expect(r.errors.join('\n')).toMatch(/G1: thiếu file video "video\/khong-co"/);
    expect(r.errors.join('\n')).not.toMatch(/G1 (không được|chủ đề)/);
    const none = await validate({ content: content([lesson(), review()]), checkQuality: false });
    expect(none.errors.join('\n')).not.toMatch(/video/);
  });
  it('--strict-v2: bài legacy là lỗi, mặc định là cảnh báo', async () => {
    const legacy = { id: 'old', topicId: 'animals', items: ['a'], reward: 'st', gameType: 'find-it', params: {}, script: { intro: { vi: 'x' } } };
    const c = content([lesson(), review()], [legacy]);
    expect((await run(c)).warnings.join('\n')).toMatch(/còn 1 bài legacy/);
    expect((await run(c, true)).errors.join('\n')).toMatch(/old: còn dạng legacy/);
  });
});
