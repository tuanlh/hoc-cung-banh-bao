import type { GameTypeV2, LearningItem, Lesson, LessonV2, Sticker, Topic, VoiceLine } from './schema';

/** Sau `content:build`, mọi VoiceRef đã được chuẩn hoá thành AudioRef (string). */
export type ResolvedTopic = Omit<Topic, 'introVoice'> & { introVoice: string };
export type LessonScriptResolved = {
  intro: string;
  prompt?: string;
  outro?: string;
  hints?: Record<string, string>;
};
export type LessonFormat = 'legacy' | 'v2';

/** Game step trong file sinh: item là id (chưa resolve), VoiceRef đã thành AudioRef. */
export interface GeneratedGameStep {
  gameType: GameTypeV2;
  params: Record<string, unknown>;
  /** Thiếu = dùng toàn bộ itemIds của bài. */
  itemIds?: string[];
  script?: { intro?: string };
}

/** Bài dạng cũ trong file sinh (`format`/`games` do build thêm; thiếu thì loader tự chuẩn hoá). */
export type LessonData = Omit<Lesson, 'script'> & {
  script: LessonScriptResolved;
  format?: 'legacy';
  games?: GeneratedGameStep[];
};
/** Bài dạng V2 trong file sinh. */
export type LessonDataV2 = Omit<LessonV2, 'script' | 'games'> & {
  format: 'v2';
  script: Omit<LessonScriptResolved, 'prompt'>;
  games: [GeneratedGameStep, GeneratedGameStep, GeneratedGameStep];
};
export type AnyLessonData = LessonData | LessonDataV2;

export interface GeneratedContent {
  topics: ResolvedTopic[];
  items: LearningItem[];
  lessons: AnyLessonData[];
  stickers: Sticker[];
  voiceLines: VoiceLine[];
}

export interface ResolvedGameStep {
  gameType: GameTypeV2;
  params: Record<string, unknown>;
  items: LearningItem[];
  script?: { intro?: string };
}

/** Bài học đã resolve đầy đủ item. */
export interface ResolvedLesson extends Omit<LessonData, 'items' | 'format' | 'games'> {
  format: LessonFormat;
  /** Bài cũ: 1 phần tử; bài V2: đúng 3. */
  games: ResolvedGameStep[];
  /** V2: toàn bộ item của bài (gốc). */
  itemIds: string[];
  /**
   * @deprecated — xoá ở W4 sau T121. Bài V2: lấy từ games[0] (chỉ để thoả kiểu); dùng `games[i]`.
   */
  gameType: LessonData['gameType'];
  /** @deprecated — xoá ở W4 sau T121 (xem gameType). */
  params: LessonData['params'];
  /** @deprecated — xoá ở W4 sau T121. Bài V2: = itemIds đã resolve. */
  items: LearningItem[];
  /** @deprecated — xoá ở W4 sau T121 (bài V2 không có `prompt`). */
  script: LessonScriptResolved;
  /** Chỉ có ở bài V2. */
  order?: number;
  kind?: 'lesson' | 'review';
  cover?: string;
  topic: ResolvedTopic;
}

export type ResolvedLessonV2 = ResolvedLesson & {
  format: 'v2';
  games: [ResolvedGameStep, ResolvedGameStep, ResolvedGameStep];
};

export function isV2Lesson(l: ResolvedLesson): l is ResolvedLessonV2 {
  return l.format === 'v2';
}
