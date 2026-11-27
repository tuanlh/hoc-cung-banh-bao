import { createContent } from '../../../src/core/content';
import { detectFormat, legacyToStep } from '../../../src/core/content/lessonFormat';
import { isV2Lesson } from '../../../src/core/content/types';
import type { GeneratedContent } from '../../../src/core/content/types';

const data = {
  topics: [
    { id: 'b', order: 2, icon: 'x/b', color: '#ffffff', introVoice: 'vi/topic-b-intro', nameVoiceEn: 'en/b', lessons: ['l2'] },
    { id: 'a', order: 1, icon: 'x/a', color: '#ffffff', introVoice: 'vi/topic-a-intro', nameVoiceEn: 'en/a', lessons: ['l1'] },
  ],
  items: [
    { id: 'dog', en: 'dog', vi: 'chó', kind: 'word', image: 'a/dog', audioEn: 'en/dog', style: 'realistic-soft' },
    { id: 'cat', en: 'cat', vi: 'mèo', kind: 'word', image: 'a/cat', audioEn: 'en/cat', style: 'realistic-soft' },
    { id: 'cow', en: 'cow', vi: 'bò', kind: 'word', image: 'a/cow', audioEn: 'en/cow', style: 'realistic-soft' },
  ],
  lessons: [
    { id: 'l1', topicId: 'a', gameType: 'tap-to-hear', items: ['dog', 'cat'], params: {}, script: { intro: 'vi/i', outro: 'vi/o' }, reward: 's1', estimatedMinutes: 2 },
    { id: 'l2', topicId: 'b', gameType: 'tap-to-hear', items: ['ghost'], params: {}, script: { intro: 'vi/i', outro: 'vi/o' }, reward: 's1', estimatedMinutes: 2 },
    {
      id: 'v1', topicId: 'a', format: 'v2', order: 2, kind: 'lesson', itemIds: ['dog', 'cat', 'cow'],
      games: [
        { gameType: 'tap-to-hear', params: {}, script: { intro: 'vi/g1' } },
        { gameType: 'find-it', params: { rounds: 2 }, itemIds: ['dog', 'cat'] },
        { gameType: 'shadow-match', params: {}, itemIds: ['cow'] },
      ],
      script: { intro: 'vi/i', outro: 'vi/o' }, reward: 's1', estimatedMinutes: 6,
    },
    {
      id: 'v-bad-step', topicId: 'a', format: 'v2', order: 3, kind: 'lesson', itemIds: ['dog', 'cat'],
      games: [
        { gameType: 'tap-to-hear', params: {} },
        { gameType: 'find-it', params: {}, itemIds: ['cow'] },
        { gameType: 'count', params: {} },
      ],
      script: { intro: 'vi/i', outro: 'vi/o' }, reward: 's1', estimatedMinutes: 6,
    },
    {
      id: 'v-bad-item', topicId: 'a', format: 'v2', order: 4, kind: 'lesson', itemIds: ['dog', 'ghost'],
      games: [
        { gameType: 'tap-to-hear', params: {} },
        { gameType: 'find-it', params: {} },
        { gameType: 'count', params: {} },
      ],
      script: { intro: 'vi/i', outro: 'vi/o' }, reward: 's1', estimatedMinutes: 6,
    },
  ],
  stickers: [{ id: 's1', image: 'x/s1', itemId: 'dog', lessonId: 'l1' }],
  voiceLines: [],
} as unknown as GeneratedContent;

describe('content loader', () => {
  const c = createContent(data);
  it('topics() sắp theo order', () => expect(c.topics().map((t) => t.id)).toEqual(['a', 'b']));
  it('lesson(id) resolve đủ item và topic', () => {
    const l = c.lesson('l1');
    expect(l.items.map((i) => i.id)).toEqual(['dog', 'cat']);
    expect(l.topic.id).toBe('a');
  });
  it('id không tồn tại → lỗi rõ ràng', () => {
    expect(() => c.lesson('nope')).toThrow('Không tìm thấy lesson "nope"');
    expect(() => c.item('nope')).toThrow('Không tìm thấy item "nope"');
    expect(() => c.lesson('l2')).toThrow('Không tìm thấy item "ghost"');
  });
  it('bài cũ: format legacy, games 1 phần tử mang intro của bài', () => {
    const l = c.lesson('l1');
    expect(l.format).toBe('legacy');
    expect(isV2Lesson(l)).toBe(false);
    expect(l.games).toHaveLength(1);
    expect(l.games[0].gameType).toBe('tap-to-hear');
    expect(l.games[0].items.map((i) => i.id)).toEqual(['dog', 'cat']);
    expect(l.games[0].script).toEqual({ intro: 'vi/i' });
    expect(l.gameType).toBe('tap-to-hear');
  });
  it('bài V2: games[3], step.itemIds ⊆ itemIds → items đúng subset', () => {
    const l = c.lesson('v1');
    expect(l.format).toBe('v2');
    expect(isV2Lesson(l)).toBe(true);
    expect(l.itemIds).toEqual(['dog', 'cat', 'cow']);
    expect(l.games.map((g) => g.gameType)).toEqual(['tap-to-hear', 'find-it', 'shadow-match']);
    expect(l.games.map((g) => g.items.map((i) => i.id))).toEqual([['dog', 'cat', 'cow'], ['dog', 'cat'], ['cow']]);
    expect(l.games[0].script).toEqual({ intro: 'vi/g1' });
    expect(l.games[1].params).toEqual({ rounds: 2 });
  });
  it('bài V2: id item/step không tồn tại → lỗi rõ ràng', () => {
    expect(() => c.lesson('v-bad-step')).toThrow('Không tìm thấy item "cow" trong bài "v-bad-step" (game 2)');
    expect(() => c.lesson('v-bad-item')).toThrow('Không tìm thấy item "ghost"');
  });
  it('detectFormat / legacyToStep', () => {
    expect(detectFormat({ games: [] })).toBe('v2');
    expect(detectFormat({ gameType: 'count' })).toBe('legacy');
    expect(legacyToStep({ gameType: 'count', params: {}, items: ['dog'], script: { intro: 'vi/x' } }))
      .toEqual({ gameType: 'count', params: {}, itemIds: ['dog'], script: { intro: 'vi/x' } });
  });
  it('orderedLessonIds theo topic.order', () => expect(c.orderedLessonIds()).toEqual(['l1', 'l2']));
});
