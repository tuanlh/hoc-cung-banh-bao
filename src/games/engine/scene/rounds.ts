// Vòng chơi "nghe rồi chọn" dùng chung cho các game nhận diện: đọc yêu cầu, chấm lựa chọn, sang vòng mới.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LearningItem } from '../../../core/content/schema';
import { hasMasteryData, prioritizeItemsForReview, useProgress, type ItemMastery } from '../../../core/progress';
import { random } from '../../../core/random';
import { clampStartRound, type GameApi } from '../types';
import { useAlive, useRefMap, wait } from './useStage';

export function shuffled<T>(arr: T[], rnd: () => number = random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface ListenRound {
  target: LearningItem;
  choices: LearningItem[];
}

/** Mỗi vòng: 1 đích (ưu tiên mục cần ôn) + (choices − 1) mục khác. */
export function listenRounds(items: LearningItem[], rounds: number, choices: number, rnd: () => number = random, mastery?: Record<string, ItemMastery | undefined>): ListenRound[] {
  if (!items.length) return [];
  const order = hasMasteryData(mastery) ? prioritizeItemsForReview(items, mastery, { rnd }) : shuffled(items, rnd);
  return Array.from({ length: rounds }, (_, r) => {
    const target = order[r % order.length];
    const others = shuffled(items.filter((i) => i.id !== target.id), rnd).slice(0, Math.min(choices, items.length) - 1);
    return { target, choices: shuffled([target, ...others], rnd) };
  });
}

export function useListenRounds({ api, items, rounds: total, choices, promptRef, startRound, afterMs = 0, settled }: {
  api: GameApi;
  items: LearningItem[];
  rounds: number;
  choices: number;
  /** Câu thoại có `{item}`. */
  promptRef: string;
  startRound?: number;
  /** Dừng thêm trước khi sang vòng (để hiệu ứng chạy xong). */
  afterMs?: number;
  /** Chờ thêm cho tới khi hiệu ứng của lượt diễn xong (dù lời đọc ngắn hay dài). */
  settled?(): Promise<void> | undefined;
}) {
  const mastery = useMemo(() => useProgress.getState?.().itemMastery ?? {}, []);
  const rounds = useMemo(() => listenRounds(items, total, choices, random, mastery), [items, total, choices, mastery]);
  const [idx, setIdx] = useState(() => clampStartRound(startRound, total));
  const [picked, setPicked] = useState<string | null>(null);
  /** Lần chọn sai gần nhất (đổi `n` mỗi lần) để vật bị chọn lắc nhẹ. */
  const [missed, setMissed] = useState<{ id: string; n: number } | null>(null);
  const locked = useRef(false);
  const alive = useAlive();
  const refFor = useRefMap();
  const round = rounds[idx];

  useEffect(() => {
    if (!round) {
      api.complete();
      return;
    }
    locked.current = false;
    setPicked(null);
    setMissed(null);
    api.setHintTarget(refFor(round.target.id), undefined, undefined, { itemId: round.target.id });
    void api.sayPromptWithItem(promptRef, round.target);
    // eslint-disable-next-line
  }, [idx]);

  const pick = async (item: LearningItem): Promise<boolean> => {
    if (locked.current || !round) return false;
    api.reportInteraction();
    if (item.id !== round.target.id) {
      setMissed((m) => ({ id: item.id, n: (m?.n ?? 0) + 1 }));
      await api.reportAnswer(false, item);
      return false;
    }
    locked.current = true;
    setPicked(item.id);
    void (async () => {
      await api.reportAnswer(true, item);
      if (!alive.current) return;
      await api.sayItem(item);
      await settled?.();
      if (afterMs) await wait(afterMs);
      if (!alive.current) return;
      api.turnFinished();
      if (idx + 1 >= rounds.length || api.shouldWrapUp) api.complete();
      else setIdx(idx + 1);
    })();
    return true;
  };

  return { idx, round, picked, missed, pick, refFor };
}
