import type { QaProgress } from '../../../core/qa';

export interface LessonRef {
  id: string;
  topicId: string;
  gameType: string;
  reward?: string;
}

type Games3 = [boolean, boolean, boolean];
export interface ProgressFixture {
  lessons: Record<string, object>;
  stickers: string[];
  seenTutorials: string[];
  dailyMinutes: Record<string, number>;
}

const done = (id: string, gamesDone: Games3, now: string) => ({
  lessonId: id,
  gamesDone,
  bestStars: (gamesDone.every(Boolean) ? 3 : gamesDone.filter(Boolean).length) as 0 | 1 | 2 | 3,
  updatedAt: now,
  completedCount: gamesDone.every(Boolean) ? 1 : 0,
  ...(gamesDone.every(Boolean) ? { firstCompletedAt: now } : {}),
});

/** Số chủ đề hoàn thành đầy đủ ở fixture trophy-3. */
export const TROPHY_TOPICS = 3;

/**
 * Tiến độ mẫu dựng từ danh sách bài (theo thứ tự nội dung):
 * - empty: chưa chơi gì.
 * - mid: chủ đề đầu hoàn thành hết; bài đầu của chủ đề thứ hai mới xong game 1.
 * - all-done: mọi bài xong 3 game.
 * - review-done: chỉ một chủ đề (tham số topicId, mặc định chủ đề đầu) xong hết, kể cả bài review.
 * - trophy-3: 3 chủ đề đầu hoàn thành hết (đủ cho mốc cúp thứ 3).
 */
export function buildProgressFixture(kind: QaProgress, lessons: LessonRef[], now: string = new Date().toISOString(), topicId?: string): ProgressFixture {
  const topics: string[] = [];
  lessons.forEach((l) => {
    if (!topics.includes(l.topicId)) topics.push(l.topicId);
  });
  const full = new Set<string>();
  if (kind === 'all-done') topics.forEach((t) => full.add(t));
  if (kind === 'mid') topics.slice(0, 1).forEach((t) => full.add(t));
  // review-done: chỉ chủ đề `topicId` (mặc định chủ đề đầu) xong hết, gồm bài review (ô gọi cô không còn phụ thuộc review).
  if (kind === 'review-done') full.add(topicId && topics.includes(topicId) ? topicId : topics[0]);
  if (kind === 'trophy-3') topics.slice(0, TROPHY_TOPICS).forEach((t) => full.add(t));

  const out: ProgressFixture = { lessons: {}, stickers: [], seenTutorials: [], dailyMinutes: {} };
  for (const l of lessons) {
    if (full.has(l.topicId)) {
      out.lessons[l.id] = done(l.id, [true, true, true], now);
      if (l.reward && !out.stickers.includes(l.reward)) out.stickers.push(l.reward);
    }
  }
  if (kind === 'mid' && topics[1]) {
    const first = lessons.find((l) => l.topicId === topics[1]);
    if (first) out.lessons[first.id] = done(first.id, [true, false, false], now);
  }
  return out;
}
