import { create } from 'zustand';
import { content } from '../content';
import type { GameTypeV2 as GameType } from '../content/schema';
import { loadVersioned, storage } from '../storage';
import { makeMigrateV1 } from './migration';
import { applyItemOutcome, type ItemMastery } from './mastery';
import { useTeacherCallState } from '../teacher-call/state';

export type GamesDone = [boolean, boolean, boolean];
export type Stars = 0 | 1 | 2 | 3;

/** Bản ghi tiến độ bài (schema v2). */
export interface LessonProgress {
  lessonId: string;
  gamesDone: GamesDone;
  bestStars: Stars;
  updatedAt: string;
  completedCount: number;
  firstCompletedAt?: string;
}

const blank = (lessonId: string): LessonProgress => ({
  lessonId, gamesDone: [false, false, false], bestStars: 0, updatedAt: '', completedCount: 0,
});

export interface Progress {
  schemaVersion: 2;
  lessons: Record<string, LessonProgress>;
  stickers: string[];
  seenTutorials: GameType[];
  dailyMinutes: Record<string, number>;
  itemMastery: Record<string, ItemMastery>;
}

export { isTopicCompleted } from './topicCompletion';
export {
  MASTERED_STREAK,
  applyItemOutcome,
  hasMasteryData,
  isItemMastered,
  needsReview,
  needsScaffold,
  prioritizeItemsForReview,
  reviewPriorityScore,
  selectSmartItems,
  type ItemMastery,
} from './mastery';

const KEY = 'progress';
const empty = (): Progress => ({
  schemaVersion: 2, lessons: {}, stickers: [], seenTutorials: [], dailyMinutes: {}, itemMastery: {},
});

interface ProgressStore extends Progress {
  /** v2: đánh dấu game `gameIndex` xong; ghi MMKV đồng bộ. */
  completeGame(
    lessonId: string,
    gameIndex: 0 | 1 | 2,
    opts?: { estimatedSeconds?: number },
  ): { newSticker?: string; stars: Stars; lessonDone: boolean };
  /** Ghi nhận kết quả thực hành theo từng mục (`firstTry = true` khi đúng ngay lần đầu). */
  recordItemOutcome(itemId: string, firstTry: boolean, now?: string): void;
  /** CHỈ ĐỌC: game đầu tiên chưa xong (cả 3 xong => 0). */
  nextGameIndex(lessonId: string): 0 | 1 | 2;
  /** Đặt lại lượt chơi (giữ bestStars); LessonPlayer gọi khi vào lại bài đã xong. */
  resetRun(lessonId: string): void;
  /** @deprecated API v1 — đánh dấu cả 3 game xong. Giữ tới khi LessonPlayer (T096) thay thế. */
  completeLesson(lessonId: string): { newSticker?: string };
  reset(): void;
}

const persist = (p: Progress) =>
  storage.setJson(KEY, {
    schemaVersion: 2, lessons: p.lessons, stickers: p.stickers,
    seenTutorials: p.seenTutorials, dailyMinutes: p.dailyMinutes,
    itemMastery: p.itemMastery ?? {},
  });

const loadInitialProgress = (): Progress => {
  const loaded = loadVersioned<Progress>(KEY, 2, empty, {
    1: makeMigrateV1((id) => content.orderedLessonIds().includes(id)),
  });
  return {
    ...empty(),
    ...loaded,
    itemMastery: loaded.itemMastery && typeof loaded.itemMastery === 'object' ? loaded.itemMastery : {},
  };
};

export const useProgress = create<ProgressStore>((set, get) => ({
  ...loadInitialProgress(),
  recordItemOutcome(itemId, firstTry, now) {
    if (!itemId) return;
    const s = get();
    const prevMap = s.itemMastery ?? {};
    const nextItem = applyItemOutcome(prevMap[itemId], firstTry, now);
    const next: Progress = {
      ...s,
      itemMastery: { ...prevMap, [itemId]: nextItem },
    };
    persist(next);
    set({ itemMastery: next.itemMastery });
  },
  completeGame(lessonId, gameIndex, opts) {
    const lesson = content.lesson(lessonId);
    const s = get();
    const prev = s.lessons[lessonId] ?? blank(lessonId);
    const now = new Date().toISOString();
    const gamesDone = [...prev.gamesDone] as GamesDone;
    gamesDone[gameIndex] = true;
    const doneCount = gamesDone.filter(Boolean).length;
    const lessonDone = doneCount === 3 && !prev.gamesDone.every(Boolean);
    const bestStars = Math.max(prev.bestStars, doneCount) as Stars;
    const newSticker = doneCount === 3 && !s.stickers.includes(lesson.reward) ? lesson.reward : undefined;
    const today = now.slice(0, 10);
    // Mỗi game xong cộng thời lượng game (T091); chưa có estimatedSeconds (T092) thì chia đều estimatedMinutes cho 3 game.
    const seconds = opts?.estimatedSeconds ?? ((lesson.estimatedMinutes ?? 0) * 60) / 3;
    const minutes = seconds / 60;
    const rec: LessonProgress = {
      ...prev,
      gamesDone, bestStars, updatedAt: now,
      completedCount: prev.completedCount + (lessonDone ? 1 : 0),
    };
    if (doneCount === 3 && !rec.firstCompletedAt) rec.firstCompletedAt = now;
    const next: Progress = {
      ...s,
      lessons: { ...s.lessons, [lessonId]: rec },
      stickers: newSticker ? [...s.stickers, newSticker] : s.stickers,
      dailyMinutes: { ...s.dailyMinutes, [today]: (s.dailyMinutes[today] ?? 0) + minutes },
    };
    persist(next); // đồng bộ, trước khi UI chuyển cảnh (SC-014)
    set(next);
    return { newSticker, stars: bestStars, lessonDone };
  },
  nextGameIndex(lessonId) {
    const i = (get().lessons[lessonId] ?? blank(lessonId)).gamesDone.findIndex((d) => !d);
    return (i < 0 ? 0 : i) as 0 | 1 | 2;
  },
  resetRun(lessonId) {
    const s = get();
    const prev = s.lessons[lessonId];
    if (!prev) return;
    const next: Progress = {
      ...s,
      lessons: { ...s.lessons, [lessonId]: { ...prev, gamesDone: [false, false, false], updatedAt: new Date().toISOString() } },
    };
    persist(next);
    set(next);
  },
  completeLesson(lessonId) {
    // Legacy: một lần gọi = cả bài xong (mỗi lần gọi tăng completedCount như v1).
    if ((get().lessons[lessonId] ?? blank(lessonId)).gamesDone.every(Boolean)) get().resetRun(lessonId);
    let r: { newSticker?: string } = {};
    for (const i of [0, 1, 2] as const) r = get().completeGame(lessonId, i);
    return { newSticker: r.newSticker };
  },
  reset() {
    const e = empty();
    persist(e);
    set(e);
    // Xoá cả trạng thái xem cuộc gọi cô giáo; teacherCallPrefs (cài đặt camera/đồng ý) được giữ.
    useTeacherCallState.getState().reset();
  },
}));

/**
 * Bài gợi ý tiếp theo: bài đầu tiên (theo thứ tự) chưa hoàn thành (bestStars !== 3); nếu tất cả đã xong thì bài
 * có updatedAt cũ nhất.
 */
export function nextSuggested(orderedIds: string[], lessons: Progress['lessons']): string | undefined {
  if (orderedIds.length === 0) return undefined;
  const fresh = orderedIds.find((id) => lessons[id]?.bestStars !== 3);
  if (fresh) return fresh;
  const t = (id: string) => Date.parse(lessons[id]?.updatedAt ?? '') || 0;
  return [...orderedIds].sort((a, b) => t(a) - t(b))[0];
}

export const progress = {
  nextSuggestedLesson: () => nextSuggested(content.orderedLessonIds(), useProgress.getState().lessons),
  completeLesson: (id: string) => useProgress.getState().completeLesson(id),
};
