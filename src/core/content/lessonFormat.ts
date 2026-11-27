import type { AnyLessonData, GeneratedGameStep, LessonData, LessonFormat, LessonDataV2 } from './types';

/** 'v2' nếu có `games`, ngược lại 'legacy'. */
export function detectFormat(raw: unknown): LessonFormat {
  return typeof raw === 'object' && raw !== null && 'games' in raw && (raw as { games?: unknown }).games !== undefined
    ? 'v2'
    : 'legacy';
}

/** Bài cũ → đúng 1 step (không độn thành 3 game); script.intro của bài thành step.script.intro. */
export function legacyToStep(l: Pick<LessonData, 'gameType' | 'params' | 'items'> & { script: { intro: string } }): GeneratedGameStep {
  return {
    gameType: l.gameType,
    params: l.params,
    itemIds: l.items,
    script: { intro: l.script.intro },
  };
}

/** Thêm `format` (+ `games` cho bài cũ) vào bài đã parse/resolve script. Bài V2 giữ nguyên. */
export function normalizeLesson(l: AnyLessonData): AnyLessonData {
  if (detectFormat(l) === 'v2') return { ...(l as LessonDataV2), format: 'v2' };
  const old = l as LessonData;
  return { ...old, format: 'legacy', games: [legacyToStep(old)] };
}
