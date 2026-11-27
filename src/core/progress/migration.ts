import type { Migration } from '../storage';

/**
 * Migration tiến độ v1 → v2 (T090). Thuần tuý: chỉ dựa vào dữ liệu v1 và hàm kiểm "bài còn tồn tại".
 * - completedCount > 0 → record chuẩn v2 { gamesDone: [true,false,false], bestStars: 1, updatedAt: lastPlayedAt, ... }.
 * - completedCount === 0 / không hợp lệ → không tạo record.
 * - id bài không còn tồn tại → bỏ. stickers/seenTutorials/dailyMinutes giữ nguyên.
 */
export function makeMigrateV1(lessonExists: (id: string) => boolean): Migration {
  return (old) => {
    const oldLessons = (old.lessons ?? {}) as Record<string, Record<string, unknown> | undefined>;
    const lessons: Record<string, unknown> = {};
    for (const [id, p] of Object.entries(oldLessons)) {
      const count = typeof p?.completedCount === 'number' ? p.completedCount : 0;
      if (!p || count <= 0 || !lessonExists(id)) continue;
      const updatedAt = typeof p.lastPlayedAt === 'string' ? p.lastPlayedAt : '';
      lessons[id] = {
        lessonId: id,
        gamesDone: [true, false, false],
        bestStars: 1,
        updatedAt,
        completedCount: count,
        firstCompletedAt: typeof p.firstCompletedAt === 'string' ? p.firstCompletedAt : updatedAt,
      };
    }
    return {
      ...old,
      lessons,
      stickers: Array.isArray(old.stickers) ? old.stickers : [],
      seenTutorials: Array.isArray(old.seenTutorials) ? old.seenTutorials : [],
      dailyMinutes: old.dailyMinutes && typeof old.dailyMinutes === 'object' ? old.dailyMinutes : {},
      itemMastery: old.itemMastery && typeof old.itemMastery === 'object' ? old.itemMastery : {},
    };
  };
}
