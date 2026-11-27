import {
  LearningItemSchema, LessonSchema, validateLessonRules, looksLikeMissingDiacritics,
  estimateMinutes, TopicSchema,
} from '../../../src/core/content/schema';

const item = { id: 'dog', en: 'dog', vi: 'con chó', kind: 'word', image: 'animals/dog', audioEn: 'en/dog', style: 'realistic-soft' };
const lesson = (over: object = {}) =>
  LessonSchema.parse({
    id: 'animals-pets', topicId: 'animals', gameType: 'find-it', items: ['a', 'b', 'c'],
    params: { choices: 3, rounds: 3 },
    script: { intro: { vi: 'Chào Bánh Bao' }, outro: { vi: 'Giỏi quá' } },
    reward: 'sticker-puppy', estimatedMinutes: 3, ...over,
  });

describe('schema', () => {
  it('chấp nhận item hợp lệ', () => expect(LearningItemSchema.safeParse(item).success).toBe(true));
  it('từ chối id không phải kebab-case', () =>
    expect(LearningItemSchema.safeParse({ ...item, id: 'Dog_1' }).success).toBe(false));
  it('letter cần field letter, number cần value', () => {
    expect(LearningItemSchema.safeParse({ ...item, kind: 'letter' }).success).toBe(false);
    expect(LearningItemSchema.safeParse({ ...item, kind: 'number' }).success).toBe(false);
    expect(LearningItemSchema.safeParse({ ...item, kind: 'number', value: 3 }).success).toBe(true);
  });
  it('AudioRef sai định dạng bị từ chối', () =>
    expect(LearningItemSchema.safeParse({ ...item, audioEn: 'dog.mp3' }).success).toBe(false));
  it('estimatedMinutes > 5 bị từ chối', () => expect(() => lesson({ estimatedMinutes: 6 })).toThrow());
  it('topic cần ít nhất 1 lesson', () =>
    expect(
      TopicSchema.safeParse({
        id: 't', order: 1, icon: 'a/b', color: '#ffffff', introVoice: { vi: 'x' },
        nameVoiceEn: 'en/t', lessons: [],
      }).success,
    ).toBe(false));
});

describe('validateLessonRules', () => {
  it('số mục theo gameType', () => {
    expect(validateLessonRules(lesson())).toEqual([]);
    expect(validateLessonRules(lesson({ items: ['a', 'b'] }))).toHaveLength(1);
    expect(validateLessonRules(lesson({ gameType: 'video', items: ['a', 'b'], params: {} }))).toHaveLength(1);
    expect(
      validateLessonRules(lesson({ gameType: 'count', items: Array(11).fill('a'), params: { to: 5 } })),
    ).toHaveLength(1);
  });
  it('tham số vi phạm', () => {
    expect(
      validateLessonRules(lesson({ gameType: 'drag-match', items: ['a', 'b', 'c'], params: { snapRadiusDp: 40 } })),
    ).toHaveLength(1);
    expect(validateLessonRules(lesson({ gameType: 'pop-balloons', params: { maxOnScreen: 6 } }))).toHaveLength(1);
    expect(validateLessonRules(lesson({ params: { choices: 4 } }))).toHaveLength(1);
  });
  it('ước lượng thời lượng = số lượt x 60s', () =>
    expect(estimateMinutes(lesson({ params: { rounds: 6 } }))).toBe(6));
});

describe('looksLikeMissingDiacritics', () => {
  it('phát hiện thiếu dấu', () => expect(looksLikeMissingDiacritics('Banh Bao oi minh choi nhe')).toBe(true));
  it('câu có dấu hợp lệ', () => expect(looksLikeMissingDiacritics('Bánh Bao ơi, mình chơi nhé')).toBe(false));
});
