import { random } from '../random';

/** Thống kê thành thạo theo từng mục từ vựng/chữ cái/số (lưu cục bộ trong MMKV). */
export interface ItemMastery {
  exposures: number;
  firstTryCorrect: number;
  wrongCount: number;
  streak: number;
  lastSeenAt: string;
}

export const MASTERED_STREAK = 2;

const HOUR_MS = 3_600_000;
const DAY_HOURS = 24;

/** Cập nhật bản ghi thành thạo sau một lượt: `firstTry = true` khi bé chọn đúng ngay lần đầu. */
export function applyItemOutcome(
  prev: ItemMastery | undefined,
  firstTry: boolean,
  now: string = new Date().toISOString(),
): ItemMastery {
  return {
    exposures: (prev?.exposures ?? 0) + 1,
    firstTryCorrect: (prev?.firstTryCorrect ?? 0) + (firstTry ? 1 : 0),
    wrongCount: (prev?.wrongCount ?? 0) + (firstTry ? 0 : 1),
    streak: firstTry ? (prev?.streak ?? 0) + 1 : 0,
    lastSeenAt: now,
  };
}

/** Mục đã vững khi trả lời đúng lần đầu ít nhất 2 lượt liên tiếp. */
export function isItemMastered(m: ItemMastery | undefined): boolean {
  return !!m && m.streak >= MASTERED_STREAK;
}

/** Mục từng sai và chưa lấy lại chuỗi vững -> ưu tiên ôn lại nhẹ nhàng. */
export function needsReview(m: ItemMastery | undefined): boolean {
  return !!m && m.wrongCount > 0 && m.streak < MASTERED_STREAK;
}

/** Mục cần gợi ý sớm hơn một chút trong lúc chơi (bé từng lúng túng). */
export function needsScaffold(m: ItemMastery | undefined): boolean {
  return needsReview(m);
}

/** Kiểm tra kho mastery có dữ liệu hợp lệ hay đang rỗng. */
export function hasMasteryData(mastery: Record<string, ItemMastery | undefined> | undefined): boolean {
  if (!mastery) return false;
  for (const k in mastery) {
    if (Object.prototype.hasOwnProperty.call(mastery, k) && mastery[k] && mastery[k]!.exposures > 0) return true;
  }
  return false;
}

/**
 * Điểm ưu tiên ôn tập (cao hơn = ưu tiên xuất hiện trước):
 * - Từng sai chưa vững: 100+ (tăng theo số lần sai chưa gỡ và độ lâu chưa gặp)
 * - Chưa từng gặp: 50
 * - Đang làm quen (chưa đủ streak vững): 40 + độ lâu chưa gặp
 * - Đã vững: 0..35 tăng dần theo số ngày chưa ôn (giữ khoảng cách lặp lại nhẹ nhàng)
 */
export function reviewPriorityScore(m: ItemMastery | undefined, nowMs: number = Date.now()): number {
  if (!m || m.exposures === 0) return 50;
  const seenMs = m.lastSeenAt ? Date.parse(m.lastSeenAt) : NaN;
  const daysSince = Number.isFinite(seenMs) ? Math.max(0, (nowMs - seenMs) / (HOUR_MS * DAY_HOURS)) : 30;
  if (needsReview(m)) {
    const gap = Math.max(1, m.wrongCount - m.streak);
    return 100 + Math.min(50, gap * 15) + Math.min(30, daysSince * 2);
  }
  if (!isItemMastered(m)) {
    return 40 + Math.min(40, daysSince * 4);
  }
  return Math.min(35, daysSince * 3);
}

/**
 * Sắp xếp danh sách mục theo độ ưu tiên ôn tập nhẹ nhàng (mục bé từng nhầm / lâu chưa ôn lên trước,
 * mục cùng nhóm có dao động ngẫu nhiên nhẹ để mỗi lượt chơi vẫn tươi mới).
 */
export function prioritizeItemsForReview<T extends { id: string }>(
  items: readonly T[],
  mastery: Record<string, ItemMastery | undefined> = {},
  opts?: { nowMs?: number; rnd?: () => number },
): T[] {
  const nowMs = opts?.nowMs ?? Date.now();
  const rnd = opts?.rnd ?? random;
  return items
    .map((item) => ({
      item,
      weight: reviewPriorityScore(mastery[item.id], nowMs) + rnd() * 0.1,
    }))
    .sort((a, b) => b.weight - a.weight)
    .map((entry) => entry.item);
}

/** Chọn tối đa `count` mục ưu tiên ôn tập từ danh sách `items`. */
export function selectSmartItems<T extends { id: string }>(
  items: readonly T[],
  mastery: Record<string, ItemMastery | undefined> = {},
  count: number,
  opts?: { nowMs?: number; rnd?: () => number },
): T[] {
  if (count <= 0 || items.length === 0) return [];
  return prioritizeItemsForReview(items, mastery, opts).slice(0, count);
}
