/** Chủ đề đã xong: có ít nhất 1 bài và mọi bài (gồm review) có bestStars === 3. */
export function isTopicCompleted(
  topic: { lessons: string[] },
  lessons: Record<string, { bestStars: number } | undefined>,
): boolean {
  return topic.lessons.length > 0 && topic.lessons.every((id) => lessons[id]?.bestStars === 3);
}
