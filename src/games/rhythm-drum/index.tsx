import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { content } from '../../core/content';
import type { LearningItem } from '../../core/content/schema';
import { QA, QaTarget } from '../../core/qa';
import { random } from '../../core/random';
import { BigTouchable, NAV_CLEAR_TOP, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { Backdrop, Burst, Face, shuffled, useAlive, useRefMap, useStage, wait } from '../engine/scene';
import { clampStartRound } from '../engine/types';

export const paramsSchema = z.object({ rounds: z.number().int().min(1).max(4).default(3) });
export type DrumParams = z.infer<typeof paramsSchema>;

export const PROMPT_REF = 'vi/prompt-rhythm-drum';
/** Khoảng tối thiểu giữa hai tiếng trống được tính (để kịp đọc số). Không chấm nhịp. */
export const BEAT_GAP_MS = 550;
const DRUM = require('../../../assets/images/ui/drum.webp');
/** Số lớn nhất của một lượt gõ (nhiều hơn thì bé 4 tuổi mỏi tay). */
export const MAX_BEATS = 8;

/** Mục dùng để đọc khi đếm: số k (lấy từ bài nếu có, không thì từ kho nội dung). */
export function countingItem(items: LearningItem[], k: number): LearningItem {
  return items.find((i) => i.value === k) ?? content.item(`number-${k}`);
}

/** Gõ trống đếm: app đọc một số, bé gõ trống đúng ngần ấy tiếng; mỗi tiếng được đếm to. Gõ dư không tính, không chê. */
export function RhythmDrum({ lesson, params, api, startRound }: GameProps<DrumParams>) {
  const pool = useMemo(() => shuffled(lesson.items.filter((i) => (i.value ?? 99) <= MAX_BEATS), random), [lesson.items]);
  const [idx, setIdx] = useState(() => clampStartRound(startRound, params.rounds));
  const [beats, setBeats] = useState(0);
  const count = useRef(0);
  const lastBeat = useRef(0);
  const finished = useRef(false);
  const bounce = useRef(new Animated.Value(1)).current;
  const alive = useAlive();
  const refFor = useRefMap();
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const target = pool.length ? pool[idx % pool.length] : undefined;
  const goal = target?.value ?? 0;

  useEffect(() => {
    if (!target || idx >= params.rounds) {
      api.complete();
      return;
    }
    count.current = 0;
    finished.current = false;
    setBeats(0);
    api.setHintTarget(refFor('drum'), undefined, undefined, { itemId: target.id });
    void api.sayPromptWithItem(PROMPT_REF, target);
    // eslint-disable-next-line
  }, [idx]);

  const beat = async () => {
    if (!target || finished.current) return;
    const now = Date.now();
    if (now - lastBeat.current < BEAT_GAP_MS) return;
    lastBeat.current = now;
    api.reportInteraction();
    count.current += 1;
    const k = count.current;
    setBeats(k);
    bounce.setValue(0.86);
    Animated.spring(bounce, { toValue: 1, friction: 3, tension: 140, useNativeDriver: true }).start();
    api.say('sfx/tap', { channel: 'sfx' });
    const spoken = api.sayItem(countingItem(lesson.items, k));
    if (k < goal) return;
    finished.current = true;
    await spoken;
    if (!alive.current) return;
    await api.reportAnswer(true, target);
    if (!alive.current) return;
    await api.sayItem(target);
    await wait(400);
    if (!alive.current) return;
    api.turnFinished();
    if (idx + 1 >= params.rounds || api.shouldWrapUp) api.complete();
    else setIdx(idx + 1);
  };

  const drum = Math.max(theme.touch.min, Math.min(220, stage.height - NAV_CLEAR_TOP - 20, stage.width * 0.34));
  const bead = Math.min(44, Math.floor((stage.width * 0.6) / Math.max(1, goal)) - 8);
  return (
    <View style={styles.root} testID="rhythm-drum" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind="meadow" width={stage.width} height={stage.height} />}
      {stage.ready && target && (
        <>
          <View style={styles.beads} pointerEvents="none" testID={`beats-${beats}`}>
            {Array.from({ length: goal }, (_, i) => (
              <View key={i} style={[styles.bead, { width: bead, height: bead, borderRadius: bead / 2 }, i < beats && styles.beadOn]} />
            ))}
          </View>
          <View style={styles.row}>
            <Face item={target} size={drum * 0.8} highlight={speakingId === target.id} />
            <View ref={refFor('drum')} collapsable={false}>
              <Animated.View style={{ transform: [{ scale: bounce }] }}>
                <BigTouchable testID="drum" onPress={beat} style={[styles.hit, { width: drum, height: drum }]}>
                  <Image source={DRUM} style={{ width: drum, height: drum }} resizeMode="contain" />
                  <QaTarget id={QA && beats < goal ? 'target-correct' : undefined} data={QA ? { k: `${idx}-${beats}` } : undefined} />
                </BigTouchable>
              </Animated.View>
            </View>
          </View>
          {beats >= goal && <Burst x={stage.width / 2} y={stage.height / 2} />}
        </>
      )}
    </View>
  );
}

export const rhythmDrumGame: GameDefinition<DrumParams> = defineLegacyGame({
  type: 'rhythm-drum',
  paramsSchema,
  slots: ['G2', 'G3'],
  estimatedSeconds: 75,
  itemRules: { min: 1, max: 10, kinds: ['number'] },
  Component: RhythmDrum,
});
registerGame(rhythmDrumGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  beads: { position: 'absolute', top: 14, left: 180, right: 20, flexDirection: 'row', justifyContent: 'center', gap: 8 },
  bead: { backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 4, borderColor: theme.colors.primary },
  beadOn: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 48, paddingTop: NAV_CLEAR_TOP * 0.6 },
  hit: { padding: 0, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
});
