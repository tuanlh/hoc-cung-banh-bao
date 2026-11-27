import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { assets } from '../../core/content';
import type { LearningItem } from '../../core/content/schema';
import type { ViewHandle } from '../../core/guidance';
import { QA, QaTarget, qaTargetIds } from '../../core/qa';
import { random } from '../../core/random';
import { hasMasteryData, prioritizeItemsForReview, useProgress, type ItemMastery } from '../../core/progress';
import { BigTouchable, ContentLabel, centredRowTop, fitRowBelowNav, GAME_ROW_GAP, useScreenMetrics, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { clampStartRound } from '../engine/types';

export const paramsSchema = z.object({
  choices: z.union([z.literal(2), z.literal(3)]).default(3),
  rounds: z.number().int().min(1).max(4).default(3),
});
export type ShadowMatchParams = z.infer<typeof paramsSchema>;

/** Số lần sai liên tiếp thì làm nổi bóng đúng + đọc từ đích. */
export const WRONG_BEFORE_HINT = 2;
export const PROMPT_REF = 'vi/prompt-shadow-match';

export interface Round {
  target: LearningItem;
  choices: LearningItem[];
}

export function shuffle<T>(arr: T[], rnd: () => number = random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Mỗi vòng: 1 đích + (choices-1) mồi; ưu tiên mục cần ôn khi có dữ liệu mastery. */
export function buildRounds(
  items: LearningItem[],
  rounds: number,
  choices: number,
  rnd: () => number = random,
  mastery?: Record<string, ItemMastery | undefined>,
): Round[] {
  const n = Math.min(choices, items.length);
  const order = hasMasteryData(mastery) ? prioritizeItemsForReview(items, mastery, { rnd }) : shuffle(items, rnd);
  return Array.from({ length: rounds }, (_, r) => {
    const target = order[r % order.length];
    const others = shuffle(items.filter((i) => i.id !== target.id), rnd).slice(0, n - 1);
    return { target, choices: shuffle([target, ...others], rnd) };
  });
}

function Shadow({ item, size, revealed, glow, shake }: { item: LearningItem; size: number; revealed: boolean; glow: boolean; shake: number }) {
  const x = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (shake === 0) return;
    Animated.sequence([
      Animated.timing(x, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(x, { toValue: -10, duration: 80, useNativeDriver: true }),
      Animated.timing(x, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [shake, x]);
  useEffect(() => {
    if (!revealed) {
      pop.setValue(1);
      return;
    }
    Animated.sequence([
      Animated.timing(pop, { toValue: 1.08, duration: 140, useNativeDriver: true }),
      Animated.timing(pop, { toValue: 1, duration: 140, useNativeDriver: true }),
    ]).start();
  }, [revealed, pop]);
  const src = assets.image(item.image);
  return (
    <Animated.View
      style={[
        styles.card,
        { width: size, height: size, transform: [{ translateX: x }, { scale: pop }] },
        glow && styles.glow,
        revealed && styles.revealedCard,
      ]}
    >
      {src !== undefined && (
        <Image
          source={src}
          style={{ width: size - 16, height: size - 16, tintColor: revealed ? undefined : '#000000' }}
          resizeMode="contain"
          testID={revealed ? `color-${item.id}` : `shadow-${item.id}`}
        />
      )}
    </Animated.View>
  );
}

/**
 * Bóng đen: nghe "Bóng nào là của … nhỉ?" rồi chạm đúng bóng. Chạm sai chỉ lắc + boing (KHÔNG đọc từ của bóng bị chạm —
 * ngoại lệ có chủ ý FR-004, D11); sau 2 lần sai làm nổi bóng đúng + đọc từ đích. Đúng → bóng hiện màu + nhãn + đọc từ EN.
 */
export function ShadowMatch({ step, params, api, startRound }: GameProps<ShadowMatchParams>) {
  const items = step.items;
  const initialMastery = useMemo(() => useProgress.getState?.().itemMastery ?? {}, []);
  const rounds = useMemo(() => buildRounds(items, params.rounds, params.choices, random, initialMastery), [items, params.rounds, params.choices, initialMastery]);
  const [idx, setIdx] = useState(() => clampStartRound(startRound, params.rounds));
  const [wrong, setWrong] = useState(0);
  const [shakes, setShakes] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<string | null>(null);
  const locked = useRef(false);
  const alive = useRef(true);
  const speakingId = useSpeakingItem();
  const metrics = useScreenMetrics();
  const refs = useRef<Record<string, React.RefObject<ViewHandle | null>>>({});
  const refFor = (id: string) => (refs.current[id] ??= React.createRef<ViewHandle>());
  const round = rounds[idx];

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!round) return api.complete();
    locked.current = false;
    setWrong(0);
    setRevealed(null);
    api.setHintTarget(refFor(round.target.id), undefined, undefined, { itemId: round.target.id });
    void api.sayPromptWithItem(PROMPT_REF, round.target);
    // eslint-disable-next-line
  }, [idx]);

  const onPick = async (item: LearningItem) => {
    if (locked.current || !round) return;
    api.reportInteraction();
    if (item.id !== round.target.id) {
      const n = wrong + 1;
      setWrong(n);
      setShakes((s) => ({ ...s, [item.id]: (s[item.id] ?? 0) + 1 }));
      await api.reportAnswer(false); // KHÔNG truyền mục bị chạm: host không đọc từ của bóng sai
      if (alive.current && n >= WRONG_BEFORE_HINT) void api.sayItem(round.target); // gợi ý: đọc từ đích, bóng đúng nổi bật
      return;
    }
    locked.current = true;
    setRevealed(item.id);
    await api.reportAnswer(true, item);
    if (!alive.current) return;
    await api.sayItem(item);
    if (!alive.current) return;
    api.turnFinished();
    if (idx + 1 >= rounds.length || api.shouldWrapUp) api.complete();
    else setIdx(idx + 1);
  };

  if (!round) return null;
  // Hàng bóng nằm dưới dải nút nav, chừa 78dp cho nhãn khi bóng hiện màu.
  const size = fitRowBelowNav(metrics, round.choices.length, 200, 78);
  const qaIds = QA ? qaTargetIds(round.choices.map((c) => c.id === round.target.id)) : [];
  return (
    <View style={[styles.row, { paddingTop: centredRowTop(metrics, size + 78) }]} testID="shadow-match">
      {round.choices.map((item, ci) => (
        <View key={`${idx}-${item.id}`} style={{ alignItems: 'center' }}>
          <View ref={refFor(item.id)} collapsable={false}>
            <BigTouchable testID={`choice-${item.id}`} onPress={() => onPick(item)} style={{ padding: 0, backgroundColor: 'transparent', elevation: 0 }}>
              <Shadow
                item={item}
                size={size}
                revealed={revealed === item.id}
                glow={wrong >= WRONG_BEFORE_HINT && item.id === round.target.id && revealed === null}
                shake={shakes[item.id] ?? 0}
              />
              <QaTarget id={qaIds[ci]} />
            </BigTouchable>
          </View>
          {revealed === item.id && <ContentLabel item={item} highlight={speakingId === item.id} />}
        </View>
      ))}
    </View>
  );
}

export const shadowMatchGame: GameDefinition<ShadowMatchParams> = defineLegacyGame({
  type: 'shadow-match',
  paramsSchema,
  slots: ['G2'],
  estimatedSeconds: 75,
  itemRules: { min: 2, max: 6, kinds: ['word'] },
  Component: ShadowMatch,
});
registerGame(shadowMatchGame);

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: GAME_ROW_GAP },
  card: {
    alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.white, borderRadius: theme.radius,
    borderWidth: 4, borderColor: theme.colors.white,
  },
  glow: { borderColor: theme.colors.primary },
  revealedCard: { borderColor: theme.colors.accent },
});
