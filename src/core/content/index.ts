import { content as generated } from './generated/content.generated';
import * as assetMap from './generated/assetMap.generated';
import type { GeneratedContent, ResolvedGameStep, ResolvedLesson, ResolvedTopic } from './types';
import type { LearningItem, Sticker } from './schema';
import { legacyToStep } from './lessonFormat';

export type { ResolvedLesson, ResolvedTopic, LessonData, ResolvedGameStep, ResolvedLessonV2, LessonFormat } from './types';
export { isV2Lesson } from './types';
export { detectFormat, legacyToStep, normalizeLesson } from './lessonFormat';
export * from './schema';

export interface ContentApi {
  topics(): ResolvedTopic[];
  lesson(id: string): ResolvedLesson;
  item(id: string): LearningItem;
  sticker(id: string): Sticker;
  /** Tất cả bài theo thứ tự (topic.order, thứ tự lesson trong topic). */
  orderedLessonIds(): string[];
}

export function createContent(
  data: GeneratedContent,
): ContentApi {
  const items = new Map(data.items.map((i) => [i.id, i]));
  const lessons = new Map(data.lessons.map((l) => [l.id, l]));
  const topics = new Map(data.topics.map((t) => [t.id, t]));
  const stickers = new Map(data.stickers.map((s) => [s.id, s]));
  const need = <T>(m: Map<string, T>, kind: string, id: string): T => {
    const v = m.get(id);
    if (!v) throw new Error(`Không tìm thấy ${kind} "${id}"`);
    return v;
  };
  return {
    topics: () => [...data.topics].sort((a, b) => a.order - b.order),
    item: (id) => need(items, 'item', id),
    sticker: (id) => need(stickers, 'sticker', id),
    lesson(id) {
      const l = need(lessons, 'lesson', id);
      const topic = need(topics, 'topic', l.topicId);
      if (l.format === 'v2') {
        const { games: rawGames, itemIds, ...rest } = l;
        const all = itemIds.map((i) => need(items, 'item', i));
        const games = rawGames.map((g, n) => ({
          gameType: g.gameType,
          params: g.params,
          items: (g.itemIds ?? itemIds).map((i) => {
            if (!itemIds.includes(i)) throw new Error(`Không tìm thấy item "${i}" trong bài "${l.id}" (game ${n + 1})`);
            return need(items, 'item', i);
          }),
          ...(g.script ? { script: g.script } : {}),
        })) as ResolvedGameStep[];
        return {
          ...rest,
          format: 'v2',
          games,
          itemIds,
          items: all,
          // @deprecated: lấy từ games[0] chỉ để thoả kiểu (xoá ở W4 sau T121).
          gameType: games[0].gameType as ResolvedLesson['gameType'],
          params: games[0].params,
          topic,
        };
      }
      const steps = l.games ?? [legacyToStep(l)];
      const resolved = l.items.map((i) => need(items, 'item', i));
      const rest: Omit<typeof l, 'games'> & { games?: unknown } = { ...l };
      delete rest.games;
      return {
        ...rest,
        format: 'legacy',
        games: steps.map((g) => ({
          gameType: g.gameType,
          params: g.params,
          items: g.itemIds ? g.itemIds.map((i) => need(items, 'item', i)) : resolved,
          ...(g.script ? { script: g.script } : {}),
        })),
        itemIds: l.items,
        items: resolved,
        topic,
      };
    },
    orderedLessonIds: () =>
      [...data.topics].sort((a, b) => a.order - b.order).flatMap((t) => t.lessons),
  };
}

export const content = createContent(generated);


/** Resolve ref → module id của require() (undefined nếu thiếu → game bỏ qua vật đó). */
export const assets = {
  image: (ref?: string): number | undefined => (ref ? assetMap.images[ref] : undefined),
  audio: (ref?: string): number | undefined => (ref ? assetMap.audio[ref] : undefined),
  video: (ref?: string): number | undefined => (ref ? assetMap.video[ref] : undefined),
};
