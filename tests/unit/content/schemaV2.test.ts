import {
  LearningItemSchema, LessonSchemaV2, TopicSchemaV2, VoiceLineSchema, GameStepSchema,
} from '../../../src/core/content/schema';

const item = { id: 'dog', en: 'dog', vi: 'con chó', kind: 'word', image: 'animals/dog', audioEn: 'en/dog', style: 'realistic-soft' };
const step = (gameType: string) => ({ gameType, params: {} });
const lesson = (over: object = {}) => ({
  id: 'animals-pets', topicId: 'animals', order: 1, kind: 'lesson', itemIds: ['a', 'b', 'c'],
  games: [step('tap-to-hear'), step('find-it'), step('memory-match')],
  script: { intro: { vi: 'Chào' }, outro: { vi: 'Giỏi' } }, reward: 'sticker-puppy', estimatedMinutes: 7, ...over,
});

describe('LearningItem regex chữ nội dung', () => {
  it('en hợp lệ / sai', () => {
    expect(LearningItemSchema.safeParse({ ...item, en: "It's a dog!" }).success).toBe(true);
    expect(LearningItemSchema.safeParse({ ...item, en: 'cá_voi' }).success).toBe(false);
  });
  it('letter đúng 1 ký tự khớp regex', () => {
    const l = { ...item, kind: 'letter' };
    expect(LearningItemSchema.safeParse({ ...l, letter: 'A' }).success).toBe(true);
    expect(LearningItemSchema.safeParse({ ...l, letter: '@' }).success).toBe(false);
    expect(LearningItemSchema.safeParse({ ...l, letter: 'AB' }).success).toBe(false);
  });
});

describe('LessonSchemaV2', () => {
  it('hợp lệ, estimatedMinutes > 5 vẫn ok', () => expect(LessonSchemaV2.safeParse(lesson()).success).toBe(true));
  it('games phải đúng 3 phần tử', () => {
    expect(LessonSchemaV2.safeParse(lesson({ games: [step('find-it'), step('jigsaw')] })).success).toBe(false);
  });
  it('kind sai / thiếu itemIds bị từ chối', () => {
    expect(LessonSchemaV2.safeParse(lesson({ kind: 'x' })).success).toBe(false);
    expect(LessonSchemaV2.safeParse(lesson({ itemIds: ['a'] })).success).toBe(false);
  });
  it('GameStep nhận gameType mới và itemIds/script tuỳ chọn', () => {
    expect(GameStepSchema.safeParse({ gameType: 'jigsaw', itemIds: ['a'], script: { intro: 'vi/x' } }).success).toBe(true);
  });
  it('script.outro là tuỳ chọn', () => {
    expect(LessonSchemaV2.safeParse(lesson({ script: { intro: { vi: 'Chào' } } })).success).toBe(true);
  });
});

describe('Topic v2 + VoiceLine', () => {
  const topic = (lessons: string[]) => ({
    id: 'animals', order: 1, icon: 'a/b', color: '#ffffff', introVoice: { vi: 'x' }, nameVoiceEn: 'en/t', lessons,
  });
  it('≥ 2 bài, cuối là review', () => {
    expect(TopicSchemaV2.safeParse(topic(['animals-pets', 'animals-review'])).success).toBe(true);
    expect(TopicSchemaV2.safeParse(topic(['animals-review'])).success).toBe(false);
    expect(TopicSchemaV2.safeParse(topic(['animals-review', 'animals-pets'])).success).toBe(false);
  });
  it('purpose tutorial/transition', () => {
    for (const purpose of ['tutorial', 'transition'])
      expect(VoiceLineSchema.safeParse({ id: 'x', lang: 'vi', text: 't', purpose }).success).toBe(true);
  });
});
