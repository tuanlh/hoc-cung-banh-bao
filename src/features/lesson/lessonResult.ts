/** Kết quả lượt chơi vừa xong, LessonPlayer ghi và Celebration đọc (một lần). */
export interface LessonResult {
  lessonId: string;
  stars: number;
  newSticker?: string;
  /** Bài vừa xong là bài cuối làm đủ chủ đề (mọi bài gồm review 3 sao): Celebration hiện cúp. */
  topicCompleted?: boolean;
}

let last: LessonResult | undefined;

export function setLessonResult(r: LessonResult): void {
  last = r;
}

/** Lấy và xoá kết quả của `lessonId` (undefined nếu không có). */
export function takeLessonResult(lessonId: string): LessonResult | undefined {
  const r = last && last.lessonId === lessonId ? last : undefined;
  if (r) last = undefined;
  return r;
}
