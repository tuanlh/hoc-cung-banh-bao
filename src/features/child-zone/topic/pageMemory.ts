/**
 * Nhớ trang bài đang xem theo chủ đề trong phiên chạy (bộ nhớ, không lưu đĩa): bé chơi bài ở trang 2 rồi xong,
 * quay lại Topic phải mở đúng trang 2. App-shell reset khi vào chủ đề mới từ Lobby.
 */
const pages = new Map<string, number>();

export function rememberTopicPage(topicId: string, page: number): void {
  pages.set(topicId, page);
}

/** Trang đã nhớ của chủ đề; undefined = chưa có (dùng trang chứa bài gợi ý). */
export function recallTopicPage(topicId: string): number | undefined {
  return pages.get(topicId);
}

/** Ghi lúc bé mở một bài: trang đang xem và trang đó đã xong hết từ trước hay chưa. */
export interface PendingAdvance {
  page: number;
  wasComplete: boolean;
}
const pending = new Map<string, PendingAdvance>();

export function armAutoAdvance(topicId: string, entry: PendingAdvance): void {
  pending.set(topicId, entry);
}
/** Chỉ đọc (không xoá): màn có thể được dựng hai lần trước khi việc tự lật thật sự diễn ra. */
export function peekAutoAdvance(topicId: string): PendingAdvance | undefined {
  return pending.get(topicId);
}
export function clearAutoAdvance(topicId: string): void {
  pending.delete(topicId);
}

/** Quên trang của một chủ đề (vào chủ đề từ Lobby) hoặc tất cả. */
export function resetTopicPage(topicId?: string): void {
  if (topicId === undefined) {
    pages.clear();
    pending.clear();
  } else {
    pages.delete(topicId);
    pending.delete(topicId);
  }
}
