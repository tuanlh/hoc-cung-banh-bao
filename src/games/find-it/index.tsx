import { random } from '../../core/random';
import { hasMasteryData, prioritizeItemsForReview, useProgress, type ItemMastery } from '../../core/progress';
import { QA, QaTarget, qaTargetIds } from '../../core/qa';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import type { ViewHandle } from '../../core/guidance';
import { BigTouchable, ContentLabel, fitRowBelowNav, GAME_ROW_GAP, NAV_CLEAR_TOP, theme, useScreenMetrics } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite, playableItems } from '../engine/ItemSprite';
import { clampStartRound } from '../engine/types';
import { Backdrop, useStage, type BackdropKind } from '../engine/scene';

export const paramsSchema = z.object({
  choices: z.union([z.literal(2), z.literal(3)]).default(3),
  rounds: z.number().int().min(1).max(6).default(3),
});
export type FindItParams = z.infer<typeof paramsSchema>;

export interface Round {
  target: LearningItem;
  choices: LearningItem[];
}

/** Xáo trộn Fisher-Yates với rnd có thể tiêm vào (test). */
export function shuffle<T>(arr: T[], rnd: () => number = random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Mỗi vòng: 1 đích + (choices-1) mồi từ các mục khác; ưu tiên mục cần ôn khi có dữ liệu mastery. */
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
    const distractors = shuffle(items.filter((i) => i.id !== target.id), rnd).slice(0, n - 1);
    return { target, choices: shuffle([target, ...distractors], rnd) };
  });
}

/** Áo của khung tìm đồ theo chủ đề (spec 003). */
export const BACKDROP_BY_TOPIC: Record<string, BackdropKind> = { hello: 'sky', animals: 'meadow', 'fruits-food': 'sky', 'things-toys': 'meadow', numbers: 'pond', alphabet: 'sky' };

export function FindIt({ lesson, params, api, startRound }: GameProps<FindItParams>) {
  const items = useMemo(() => playableItems(lesson.items), [lesson.items]);
  const initialMastery = useMemo(() => useProgress.getState?.().itemMastery ?? {}, []);
  const rounds = useMemo(() => buildRounds(items, params.rounds, params.choices, random, initialMastery), [items, params.rounds, params.choices, initialMastery]);
  const [idx, setIdx] = useState(() => clampStartRound(startRound, params.rounds));
  const refs = useRef<Record<string, React.RefObject<ViewHandle | null>>>({});
  const refFor = (id: string) => (refs.current[id] ??= React.createRef<ViewHandle>());
  const metrics = useScreenMetrics();
  const round = rounds[idx];
  const locked = useRef(false);
  const alive = useRef(true);
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const [revealed, setRevealed] = useState<string | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!round) return api.complete();
    let active = true;
    locked.current = false;
    setRevealed(null);
    api.setHintTarget(refFor(round.target.id), lesson.script.prompt, undefined, { itemId: round.target.id });
    (async () => {
      if (lesson.script.prompt) await api.say(lesson.script.prompt);
      if (!active || !alive.current) return;
      await api.sayItem(round.target);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line
  }, [idx]);

  const onPick = async (item: LearningItem) => {
    if (locked.current || !round) return;
    api.reportInteraction();
    if (item.id !== round.target.id) {
      await api.reportAnswer(false, item);
      return;
    }
    locked.current = true;
    setRevealed(item.id); // từ vựng chỉ hiện sau khi chọn đúng
    await api.reportAnswer(true, item);
    if (!alive.current) return;
    await api.sayItem(item);
    if (!alive.current) return;
    api.turnFinished();
    if (idx + 1 >= rounds.length || api.shouldWrapUp) api.complete();
    else setIdx(idx + 1);
  };

  if (!round) return null;
  const isGlyph = (it: LearningItem) => it.kind === 'letter' || it.kind === 'number';
  // Chữ cái/số: chữ hiện sẵn trên thẻ (D12, ≥ 160sp); từ vựng: hình, chữ hiện sau khi chọn đúng.
  const glyph = round.choices.every(isGlyph);
  const spriteSize = fitRowBelowNav(metrics, round.choices.length, 180, glyph ? 0 : 76);
  const qaIds = QA ? qaTargetIds(round.choices.map((c) => c.id === round.target.id)) : [];
  return (
    <View style={styles.row} testID="find-it" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind={BACKDROP_BY_TOPIC[lesson.topicId] ?? 'meadow'} width={stage.width} height={stage.height} />}
      {round.choices.map((item, ci) => (
        <View key={`${idx}-${item.id}`} style={{ alignItems: 'center' }}>
          <View ref={refFor(item.id)} collapsable={false} style={revealed === item.id ? styles.matchedCard : undefined}>
            <BigTouchable testID={`choice-${item.id}`} onPress={() => onPick(item)} style={{ padding: 0 }}>
              {isGlyph(item) ? <ContentLabel item={item} highlight={speakingId === item.id} /> : <ItemSprite item={item} size={spriteSize} />}
              <QaTarget id={qaIds[ci]} />
            </BigTouchable>
          </View>
          {!isGlyph(item) && revealed === item.id && <ContentLabel item={item} highlight={speakingId === item.id} />}
        </View>
      ))}
    </View>
  );
}

export const findItGame: GameDefinition<FindItParams> = defineLegacyGame({
  type: 'find-it',
  paramsSchema,
  slots: ['G2'],
  estimatedSeconds: 60,
  itemRules: { min: 2, max: 6, kinds: ['word', 'letter', 'number', 'phrase'] },
  Component: FindIt,
});
registerGame(findItGame);

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: GAME_ROW_GAP, paddingTop: NAV_CLEAR_TOP },
  matchedCard: { borderRadius: theme.radius + 4, borderWidth: 4, borderColor: theme.colors.accent },
});
