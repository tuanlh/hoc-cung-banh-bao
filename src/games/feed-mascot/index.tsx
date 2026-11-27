import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import type { ViewHandle } from '../../core/guidance';
import { QA, QaTarget, qaTargetIds } from '../../core/qa';
import { random } from '../../core/random';
import { hasMasteryData, prioritizeItemsForReview, useProgress, type ItemMastery } from '../../core/progress';
import { BigTouchable, ContentLabel, fitRowBelowNav, GAME_ROW_GAP, NAV_CLEAR_TOP, useScreenMetrics } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite } from '../engine/ItemSprite';
import { clampStartRound } from '../engine/types';

export const paramsSchema = z.object({
  choices: z.union([z.literal(2), z.literal(3)]).default(3),
  rounds: z.number().int().min(2).max(4).default(3),
  mode: z.enum(['eat', 'give']).default('eat'),
});
export type FeedMascotParams = z.infer<typeof paramsSchema>;

export const PROMPT_REFS = { eat: 'vi/prompt-feed-mascot', give: 'vi/prompt-feed-mascot-give' } as const;
export const FLY_MS = 450;

export interface Round {
  target: LearningItem;
  choices: LearningItem[];
}

export function buildRounds(
  items: LearningItem[],
  rounds: number,
  choices: number,
  rnd: () => number = random,
  mastery?: Record<string, ItemMastery | undefined>,
): Round[] {
  const shuffle = <T,>(arr: T[]) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const n = Math.min(choices, items.length);
  const order = hasMasteryData(mastery) ? prioritizeItemsForReview(items, mastery, { rnd }) : shuffle(items);
  return Array.from({ length: rounds }, (_, r) => {
    const target = order[r % order.length];
    const others = shuffle(items.filter((i) => i.id !== target.id)).slice(0, n - 1);
    return { target, choices: shuffle([target, ...others]) };
  });
}

const BASKET = require('../../../assets/images/ui/basket.webp');

type BasketState = 'ready' | 'filled';

/**
 * Bỏ vào giỏ: app đọc tên món cần lấy. Chạm món đúng → món bay vào giỏ + đọc từ EN; món sai lắc giỏ nhẹ và host đọc từ
 * món bị chạm. (Id loại game vẫn là `feed-mascot` trong manifest/tiến độ; hai `mode` chỉ khác câu đọc.)
 */
export function FeedMascot({ step, params, api, startRound }: GameProps<FeedMascotParams>) {
  const items = step.items;
  const initialMastery = useMemo(() => useProgress.getState?.().itemMastery ?? {}, []);
  const rounds = useMemo(() => buildRounds(items, params.rounds, params.choices, random, initialMastery), [items, params.rounds, params.choices, initialMastery]);
  const [idx, setIdx] = useState(() => clampStartRound(startRound, params.rounds));
  const [basket, setBasket] = useState<BasketState>('ready');
  const [picked, setPicked] = useState<string | null>(null);
  const locked = useRef(false);
  const alive = useRef(true);
  const fly = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const basketBounce = useRef(new Animated.Value(1)).current;
  const speakingId = useSpeakingItem();
  const metrics = useScreenMetrics();
  const refs = useRef<Record<string, React.RefObject<ViewHandle | null>>>({});
  const refFor = (id: string) => (refs.current[id] ??= React.createRef<ViewHandle>());
  const round = rounds[idx];
  const promptRef = PROMPT_REFS[params.mode];

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!round) return api.complete();
    locked.current = false;
    setBasket('ready');
    setPicked(null);
    fly.setValue(0);
    basketBounce.setValue(1);
    api.setHintTarget(refFor(round.target.id), undefined, undefined, { itemId: round.target.id });
    void api.sayPromptWithItem(promptRef, round.target);
    // eslint-disable-next-line
  }, [idx]);

  const wiggle = () => {
    Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 80, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -1, duration: 120, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 80, useNativeDriver: true }),
    ]).start();
  };

  const onPick = async (item: LearningItem) => {
    if (locked.current || !round) return;
    api.reportInteraction();
    if (item.id !== round.target.id) {
      wiggle();
      await api.reportAnswer(false, item);
      return;
    }
    locked.current = true;
    setPicked(item.id);
    Animated.timing(fly, { toValue: 1, duration: FLY_MS, useNativeDriver: true }).start();
    Animated.sequence([
      Animated.delay(FLY_MS - 160),
      Animated.timing(basketBounce, { toValue: 1.12, duration: 160, useNativeDriver: true }),
      Animated.timing(basketBounce, { toValue: 1, duration: 160, useNativeDriver: true }),
    ]).start();
    setBasket('filled');
    await api.reportAnswer(true, item);
    if (!alive.current) return;
    await api.sayItem(item);
    if (!alive.current) return;
    api.turnFinished();
    if (idx + 1 >= rounds.length || api.shouldWrapUp) api.complete();
    else setIdx(idx + 1);
  };

  if (!round) return null;
  const size = fitRowBelowNav(metrics, round.choices.length + 1, 180, 80);
  const pickedIndex = Math.max(0, round.choices.findIndex((c) => c.id === picked));
  // Giỏ nằm ngay bên trái hàng món, rộng bằng một ô: món thứ i bay qua i ô + 1 ô giỏ.
  const flyX = fly.interpolate({ inputRange: [0, 1], outputRange: [0, -(pickedIndex + 1) * (size + GAME_ROW_GAP)] });
  const flyScale = fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] });
  const rotate = shake.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] });
  const qaIds = QA ? qaTargetIds(round.choices.map((c) => c.id === round.target.id)) : [];
  return (
    <View style={styles.row} testID="feed-mascot">
      <Animated.View style={{ transform: [{ rotate }, { scale: basketBounce }] }} pointerEvents="none" testID={`basket-${basket}`}>
        <Image source={BASKET} style={{ width: size, height: size }} resizeMode="contain" />
      </Animated.View>
      {round.choices.map((item, ci) => {
        const isPicked = picked === item.id;
        return (
          <View key={`${idx}-${item.id}`} style={{ alignItems: 'center' }}>
            <View ref={refFor(item.id)} collapsable={false}>
              <Animated.View style={isPicked ? { transform: [{ translateX: flyX }, { scale: flyScale }] } : undefined}>
                <BigTouchable testID={`choice-${item.id}`} onPress={() => onPick(item)} style={{ padding: 0 }}>
                  <ItemSprite item={item} size={size} />
                  {/* Đã chọn đúng: món đang bay và thu nhỏ, không còn là vùng chạm. */}
                  <QaTarget id={picked ? undefined : qaIds[ci]} />
                </BigTouchable>
              </Animated.View>
            </View>
            {isPicked && <ContentLabel item={item} highlight={speakingId === item.id} />}
          </View>
        );
      })}
    </View>
  );
}

export const feedMascotGame: GameDefinition<FeedMascotParams> = defineLegacyGame({
  type: 'feed-mascot',
  paramsSchema,
  slots: ['G2'],
  estimatedSeconds: 75,
  itemRules: { min: 2, max: 4, kinds: ['word', 'phrase'] },
  Component: FeedMascot,
});
registerGame(feedMascotGame);

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: GAME_ROW_GAP, paddingTop: NAV_CLEAR_TOP },
});
