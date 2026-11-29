import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { assets } from '../../core/content';
import type { LearningItem } from '../../core/content/schema';
import type { ViewHandle } from '../../core/guidance';
import { QA, QaTarget, qaTargetIds } from '../../core/qa';
import { random } from '../../core/random';
import { hasMasteryData, prioritizeItemsForReview, useProgress } from '../../core/progress';
import { BigTouchable, ContentLabel, centredRowTop, fitRowBelowNav, GAME_ROW_GAP, useScreenMetrics, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { clampStartRound } from '../engine/types';

export const paramsSchema = z.object({
  pairs: z.literal(2).default(2),
  rounds: z.number().int().min(1).max(3).default(2),
});
export type MemoryMatchParams = z.infer<typeof paramsSchema>;

/** Thời gian thẻ sai còn mở trước khi úp lại (không phạt). */
export const MISMATCH_MS = 1200;
export const CARD_BACK = 'ui/card-back';

export interface Card {
  /** Chỉ số thẻ trong vòng (0–3). */
  index: number;
  item: LearningItem;
}

/** Mỗi vòng dùng 2 mục (xoay vòng qua danh sách), mỗi mục 2 thẻ → 4 thẻ đã xáo. */
export function buildRound(items: LearningItem[], round: number, rnd: () => number = random): Card[] {
  const a = items[(round * 2) % items.length];
  const b = items[(round * 2 + 1) % items.length];
  const pair = a.id === b.id ? [a, items[(round * 2 + 2) % items.length]] : [a, b];
  const deck = [pair[0], pair[0], pair[1], pair[1]];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.map((item, index) => ({ index, item }));
}

/** Thẻ lật: scaleX co lại rồi mở ra khi đổi mặt. */
function Face({ card, open, isMatched, size, label, highlight, tint }: { tint?: string; card: Card; open: boolean; isMatched: boolean; size: number; label: boolean; highlight: boolean }) {
  const flip = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(flip, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: true }).start();
  }, [open, flip]);
  const front = assets.image(card.item.image ?? card.item.scene);
  const back = assets.image(CARD_BACK);
  const face = open ? front : back;
  const scaleX = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.15, 1] });
  return (
    <View style={{ alignItems: 'center', width: size }}>
      <Animated.View style={[styles.card, { width: size, height: size, transform: [{ scaleX }] }, open ? styles.front : styles.back, !open && !!tint && { backgroundColor: tint, borderColor: theme.colors.primary }, isMatched && styles.matchedCard]}>
        {face !== undefined && <Image source={face} style={{ width: size - 16, height: size - 16 }} resizeMode="contain" />}
      </Animated.View>
      {/* Nhãn rộng đúng bằng ô thẻ, chữ co vừa một dòng, không sàn cỡ chữ (quyết định người dùng 2026-11-20). */}
      {label && <ContentLabel item={card.item} highlight={highlight} fitWidth={size} />}
    </View>
  );
}

export function MemoryMatch({ lesson, step, params, api, startRound }: GameProps<MemoryMatchParams>) {
  const initialMastery = useMemo(() => useProgress.getState?.().itemMastery ?? {}, []);
  const items = useMemo(
    () => (hasMasteryData(initialMastery) ? prioritizeItemsForReview(step.items, initialMastery) : step.items),
    [step.items, initialMastery],
  );
  const maxRounds = Math.max(1, Math.min(params.rounds, Math.ceil(items.length / 2)));
  const [round, setRound] = useState(() => clampStartRound(startRound, maxRounds));
  const cards = useMemo(() => buildRound(items, round), [items, round]);
  const [open, setOpen] = useState<number[]>([]); // thẻ đang mở chưa ghép (≤ 2)
  const [matched, setMatched] = useState<string[]>([]); // id mục đã ghép
  const lock = useRef(false);
  const finished = useRef(false);
  const lastSay = useRef<Promise<void>>(Promise.resolve());
  const alive = useRef(true);
  const speakingId = useSpeakingItem();
  const metrics = useScreenMetrics();
  const refs = useRef<Record<number, React.RefObject<ViewHandle | null>>>({});
  const refFor = (i: number) => (refs.current[i] ??= React.createRef<ViewHandle>());
  // Hàng thẻ nằm dưới dải nút nav (không đè/sát nút nhà), chừa 78dp cho nhãn dưới thẻ.
  const size = fitRowBelowNav(metrics, 4, 180, 78);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const isOpen = (c: Card) => matched.includes(c.item.id) || open.includes(c.index);

  // Thẻ gợi ý: thẻ khớp với thẻ đang mở dở; không có thì thẻ chưa lật đầu tiên.
  const dangling = open.length === 1 ? cards[open[0]] : undefined;
  const hintCard =
    (dangling && cards.find((c) => c.item.id === dangling.item.id && c.index !== dangling.index)) ||
    cards.find((c) => !isOpen(c));

  useEffect(() => {
    setOpen([]);
    setMatched([]);
    lock.current = false;
  }, [round]);

  useEffect(() => {
    if (hintCard) api.setHintTarget(refFor(hintCard.index), lesson.script.prompt, undefined, { itemId: hintCard.item.id });
    // eslint-disable-next-line
  }, [round, open, matched]);

  const say = (item: LearningItem) => (lastSay.current = api.sayItem(item));
  /** Chờ tới khi lần đọc mới nhất xong (bé chạm đọc lại sẽ ngắt lần trước). */
  const saidAll = async () => {
    let p: Promise<void>;
    do {
      p = lastSay.current;
      await p;
    } while (p !== lastSay.current);
  };

  const onFlip = async (card: Card) => {
    if (finished.current) return;
    // Thẻ đang mở (kể cả đã ghép): chạm lại chỉ đọc lại từ, không lật thêm, không chấm.
    if (isOpen(card)) {
      api.reportInteraction();
      void say(card.item);
      return;
    }
    if (lock.current) return;
    api.reportInteraction();
    const nowOpen = [...open, card.index];
    setOpen(nowOpen);
    void say(card.item);
    if (nowOpen.length < 2) return;
    lock.current = true;
    const [first, second] = nowOpen.map((i) => cards[i]);
    if (first.item.id === second.item.id) {
      await api.reportAnswer(true, card.item);
      if (!alive.current) return;
      const nextMatched = [...matched, card.item.id];
      setMatched(nextMatched);
      setOpen([]);
      void say(card.item);
      await saidAll();
      if (!alive.current) return;
      lock.current = false;
      if (nextMatched.length >= 2) {
        api.turnFinished();
        if (round + 1 >= maxRounds || api.shouldWrapUp) {
          finished.current = true;
          api.complete();
        } else setRound(round + 1);
      }
      return;
    }
    // Khác nhau: úp lại sau ~1,2 s, không phạt, không đếm sai.
    await new Promise((r) => setTimeout(r, MISMATCH_MS));
    if (!alive.current) return;
    setOpen([]);
    lock.current = false;
  };

  const qaIds = QA ? qaTargetIds(cards.map((c) => c.index === hintCard?.index)) : [];
  // Nhãn: một nhãn cho mỗi mục (thẻ mở đầu tiên của mục), ≤ 4 nhãn/màn.
  const labelOwner = new Map<string, number>();
  cards.forEach((c) => {
    if (isOpen(c) && !labelOwner.has(c.item.id)) labelOwner.set(c.item.id, c.index);
  });

  return (
    <View style={[styles.row, { paddingTop: centredRowTop(metrics, size + 78) }]} testID="memory-match">
      {cards.map((card, i) => (
        <View key={`${round}-${card.index}`} ref={refFor(card.index)} collapsable={false} testID={`card-col-${card.index}`} style={{ width: size }}>
          <BigTouchable testID={`card-${card.index}`} onPress={() => onFlip(card)} style={{ padding: 0, backgroundColor: 'transparent', elevation: 0 }}>
            <Face
              card={card}
              open={isOpen(card)}
              isMatched={matched.includes(card.item.id)}
              size={size}
              label={labelOwner.get(card.item.id) === card.index}
              highlight={speakingId === card.item.id}
              tint={lesson.topic?.color}
            />
            <QaTarget id={qaIds[i]} />
          </BigTouchable>
        </View>
      ))}
    </View>
  );
}

export const memoryMatchGame: GameDefinition<MemoryMatchParams> = defineLegacyGame({
  type: 'memory-match',
  paramsSchema,
  slots: ['G3'],
  estimatedSeconds: 80,
  itemRules: { min: 2, max: 6, kinds: ['word', 'letter', 'number', 'phrase'] },
  Component: MemoryMatch,
});
registerGame(memoryMatchGame);

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: GAME_ROW_GAP },
  card: { alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius, borderWidth: 4, borderColor: theme.colors.white },
  front: { backgroundColor: theme.colors.white },
  back: { backgroundColor: theme.colors.primary },
  matchedCard: { borderColor: theme.colors.accent },
});
