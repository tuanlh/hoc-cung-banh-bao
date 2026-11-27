import type { GameApi } from '../../../src/games/engine/types';
import type { LearningItem } from '../../../src/core/content/schema';
import type { ResolvedGameStep, ResolvedLesson } from '../../../src/core/content';

export const makeApi = (over: Partial<GameApi> = {}) => {
  const api = {
    setHintTarget: jest.fn(),
    reportInteraction: jest.fn(),
    reportAnswer: jest.fn(async () => {}),
    say: jest.fn(async () => {}),
    sayItem: jest.fn(async () => {}),
    sayPromptWithItem: jest.fn(async () => {}),
    complete: jest.fn(),
    turnFinished: jest.fn(),
    shouldWrapUp: false,
    ...over,
  } as unknown as jest.Mocked<GameApi> & { shouldWrapUp: boolean };
  return api;
};

export const mkItem = (id: string, extra: Partial<LearningItem> = {}): LearningItem =>
  ({ id, en: id, vi: id, kind: 'word', image: `x/${id}`, audioEn: `en/${id}`, style: 'cute-cartoon', ...extra }) as LearningItem;

export const mkLesson = (gameType: string, ids: string[], params: object = {}, itemExtra: Partial<LearningItem> = {}): ResolvedLesson =>
  ({
    id: 'l1', topicId: 't', gameType, itemIds: ids, items: ids.map((i) => mkItem(i, itemExtra)),
    params, script: { intro: 'vi/i', prompt: 'vi/p', outro: 'vi/o' }, reward: 's', estimatedMinutes: 1, topic: {},
  }) as unknown as ResolvedLesson;

export const flush = (ms = 0) => new Promise((r) => setTimeout(r, ms));

export const mkStep = (gameType: string, ids: string[], params: object = {}, intro?: string): ResolvedGameStep =>
  ({ gameType, params, items: ids.map((i) => mkItem(i)), script: intro ? { intro } : undefined }) as unknown as ResolvedGameStep;

/** Step dựng từ bài kiểu cũ (1 game): đủ cho test component game. */
export const stepOf = (l: ResolvedLesson): ResolvedGameStep =>
  ({ gameType: l.gameType, params: l.params, items: l.items, script: { intro: l.script.intro } }) as unknown as ResolvedGameStep;
