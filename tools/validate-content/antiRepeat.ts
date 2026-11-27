/** Luật chống trùng lặp loại game (spec 003, R-DUP-1..5). */
import type { LessonV2 } from '../../src/core/content/schema';

/** Trần tỉ lệ một loại game trên tổng số lượt chơi toàn app. */
export const MAX_APP_SHARE = 0.12;
/** Mỗi chủ đề phải có ít nhất chừng này loại game khác nhau. */
export const MIN_TOPIC_TYPES = 8;
/** Chủ đề dài (từ chừng này bài) được lặp một loại tối đa 3 lần ở G2/G3. */
export const LONG_TOPIC = 8;

export function checkAntiRepeat(topics: { id: string; lessons: string[] }[], lessons: LessonV2[]): string[] {
  const errs: string[] = [];
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const total = new Map<string, number>();
  let steps = 0;
  for (const t of topics) {
    const list = t.lessons.map((id) => byId.get(id)).filter((l): l is LessonV2 => !!l);
    if (!list.length) continue;
    const triples = new Map<string, string>();
    const practice = new Map<string, number>();
    const kinds = new Set<string>();
    list.forEach((l, i) => {
      const types = l.games.map((g) => g.gameType);
      const key = types.join('>');
      const same = triples.get(key);
      if (same) errs.push(`R-DUP-1 ${t.id}: ${same} và ${l.id} trùng bộ ba ${key}`);
      triples.set(key, l.id);
      const prev = list[i - 1];
      if (prev)
        for (const s of [1, 2])
          if (prev.games[s]?.gameType === types[s]) errs.push(`R-DUP-2 ${t.id}: ${prev.id} và ${l.id} liền kề cùng G${s + 1} ${types[s]}`);
      types.forEach((type, s) => {
        kinds.add(type);
        total.set(type, (total.get(type) ?? 0) + 1);
        steps += 1;
        if (s > 0) practice.set(type, (practice.get(type) ?? 0) + 1);
      });
    });
    const cap = list.length >= LONG_TOPIC ? 3 : 2;
    for (const [type, n] of practice) if (n > cap) errs.push(`R-DUP-3 ${t.id}: ${type} xuất hiện ${n} lần ở G2/G3 (tối đa ${cap})`);
    if (kinds.size < MIN_TOPIC_TYPES) errs.push(`R-DUP-5 ${t.id}: chỉ có ${kinds.size} loại game (cần ≥ ${MIN_TOPIC_TYPES})`);
  }
  for (const [type, n] of total)
    if (n / steps > MAX_APP_SHARE) errs.push(`R-DUP-4: ${type} chiếm ${n}/${steps} lượt chơi (> ${MAX_APP_SHARE * 100}%)`);
  return errs;
}
