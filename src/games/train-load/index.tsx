import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { assets, content } from '../../core/content';
import type { LearningItem } from '../../core/content/schema';
import { QA } from '../../core/qa';
import { random } from '../../core/random';
import { ContentLabel, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite, playableItems } from '../engine/ItemSprite';
import { Backdrop, Burst, DragActor, Face, listenRounds, spread, useAlive, useRefMap, useStage, wait, Wiggle, Zone } from '../engine/scene';
import { clampStartRound } from '../engine/types';

export const paramsSchema = z.object({
  rounds: z.number().int().min(1).max(4).default(2),
  choices: z.union([z.literal(2), z.literal(3)]).default(3),
  /** Hình của món hàng khi chở theo số (một ref ảnh trong gói). */
  cargo: z.string().default('fruits-food/apple'),
});
export type TrainParams = z.infer<typeof paramsSchema>;

export const PROMPT_COUNT_REF = 'vi/prompt-train-count';
export const PROMPT_WORD_REF = 'vi/prompt-train-load';
export const DEPART_MS = 1400;
/** Số hàng nhiều nhất một toa trong một lượt (bé 4 tuổi không phải kéo quá nhiều lần). */
export const MAX_CARGO = 6;
const ENGINE = require('../../../assets/images/ui/train-engine.webp');
const WAGON = require('../../../assets/images/ui/wagon.webp');

/**
 * Tàu chở hàng. Với số: "chất 3 quả táo" → bé kéo từng quả lên toa, mỗi quả được đếm to, đủ số thì tàu chạy
 * (nối con số với số lượng). Với từ: nghe tên rồi kéo đúng món lên toa.
 */
export function TrainLoad({ lesson, params, api, startRound }: GameProps<TrainParams>) {
  const items = useMemo(() => playableItems(lesson.items), [lesson.items]);
  const counting = items.length > 0 && items.every((i) => i.kind === 'number');
  const rounds = useMemo(() => {
    if (!counting) return listenRounds(items, params.rounds, params.choices, random);
    const usable = items.filter((i) => (i.value ?? 99) <= MAX_CARGO);
    return listenRounds(usable, params.rounds, 1, random);
  }, [items, counting, params.rounds, params.choices]);
  const [idx, setIdx] = useState(() => clampStartRound(startRound, params.rounds));
  const [loaded, setLoaded] = useState(0);
  const [picked, setPicked] = useState<LearningItem | null>(null);
  const [miss, setMiss] = useState(0);
  const count = useRef(0);
  const done = useRef(false);
  const lock = useRef<string | null>(null);
  const depart = useRef(new Animated.Value(0)).current;
  const alive = useAlive();
  const refFor = useRefMap();
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const round = rounds[idx];
  const goal = counting ? (round?.target.value ?? 0) : 1;

  useEffect(() => {
    if (!round) {
      api.complete();
      return;
    }
    count.current = 0;
    done.current = false;
    setLoaded(0);
    setPicked(null);
    depart.setValue(1);
    Animated.timing(depart, { toValue: 0, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    api.setHintTarget(refFor(counting ? 'cargo' : round.target.id), undefined, undefined, { itemId: round.target.id });
    void api.sayPromptWithItem(counting ? PROMPT_COUNT_REF : PROMPT_WORD_REF, round.target);
    // eslint-disable-next-line
  }, [idx]);

  const leave = async () => {
    await wait(300);
    if (!alive.current) return;
    api.say('sfx/whoosh', { channel: 'sfx' });
    Animated.timing(depart, { toValue: -1, duration: DEPART_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
    await wait(DEPART_MS);
    if (!alive.current) return;
    api.turnFinished();
    if (idx + 1 >= rounds.length || api.shouldWrapUp) api.complete();
    else setIdx(idx + 1);
  };

  const loadOne = async (): Promise<boolean> => {
    if (done.current || !round) return false;
    count.current += 1;
    const k = count.current;
    setLoaded(k);
    const number = items.find((i) => i.value === k) ?? content.item(`number-${k}`);
    if (k < goal) {
      api.say('sfx/pop', { channel: 'sfx' });
      void api.sayItem(number);
      return false; // thùng hàng trượt về chồng để lấy quả tiếp theo
    }
    done.current = true;
    void (async () => {
      await api.sayItem(number);
      if (!alive.current) return;
      await api.reportAnswer(true, round.target);
      if (!alive.current) return;
      await api.sayItem(round.target);
      await leave();
    })();
    return false;
  };

  const loadWord = async (item: LearningItem): Promise<boolean> => {
    if (done.current || !round) return false;
    if (item.id !== round.target.id) {
      setMiss((m) => m + 1);
      await api.reportAnswer(false, item);
      return false;
    }
    done.current = true;
    setPicked(item);
    setLoaded(1);
    void (async () => {
      await api.reportAnswer(true, item);
      if (!alive.current) return;
      await api.sayItem(item);
      await leave();
    })();
    return true;
  };

  const wagonW = Math.max(220, Math.min(340, stage.width * 0.44));
  const trainY = stage.height - wagonW * 0.26;
  const wagon = { x: stage.width * 0.58, y: trainY };
  const crate = Math.max(theme.touch.min, Math.min(130, Math.floor(stage.height * 0.34)));
  const n = counting ? 1 : (round?.choices.length ?? 1);
  const homes = spread(n, stage.width * 0.24, stage.width * (counting ? 0.76 : 0.96), crate / 2 + 14);
  const slide = depart.interpolate({ inputRange: [-1, 0, 1], outputRange: [-stage.width, 0, stage.width] });
  const chip = Math.min(58, Math.floor((wagonW * 0.72) / Math.max(1, Math.ceil(goal / (goal > 3 ? 2 : 1)))));
  const full = loaded >= goal && !!round;
  const dropZone = { x: wagon.x, y: wagon.y - wagonW * 0.12 };

  return (
    <View style={styles.root} testID="train-load" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind="sky" width={stage.width} height={stage.height} />}
      {stage.ready && round && (
        <>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateX: slide }] }]}>
            <Image source={ENGINE} style={{ position: 'absolute', width: wagonW * 0.72, height: wagonW * 0.72, left: wagon.x - wagonW * 1.12, top: trainY - wagonW * 0.46 }} resizeMode="contain" />
            <Image source={WAGON} style={{ position: 'absolute', width: wagonW, height: wagonW, left: wagon.x - wagonW / 2, top: trainY - wagonW * 0.55 }} resizeMode="contain" />
            <View style={[styles.load, { left: wagon.x - wagonW * 0.4, width: wagonW * 0.8, top: trainY - wagonW * 0.13 - chip * (goal > 3 ? 1 : 0.5) }]}>
              {Array.from({ length: goal }, (_, i) => (
                <View key={i} style={[styles.chip, { width: chip, height: chip }, i < loaded && styles.chipOn]} testID={i < loaded ? `loaded-${i + 1}` : `empty-${i + 1}`}>
                  {i < loaded &&
                    (picked ? (
                      <ItemSprite item={picked} size={chip} bare />
                    ) : (
                      <Image source={assets.image(params.cargo)} style={{ width: chip - 6, height: chip - 6 }} resizeMode="contain" />
                    ))}
                </View>
              ))}
            </View>
          </Animated.View>
          <Zone at={dropZone} width={wagonW * 0.9} height={wagonW * 0.34} testID="wagon-zone" qaId={QA && !full ? 'target-zone-correct' : undefined} />
          {counting ? (
            <>
              {/* Biển số cần chở ở góc trên phải: chỗ trống, không che đầu tàu, toa hay nút điều hướng. */}
              <View pointerEvents="none" style={styles.goal}>
                <ContentLabel item={round.target} highlight={speakingId === round.target.id} style={styles.goalGlyph} />
              </View>
              <DragActor
                id="cargo"
                viewRef={refFor('cargo')}
                home={homes[0]}
                width={crate}
                height={crate}
                zones={[dropZone]}
                radius={Math.max(110, wagonW * 0.45)}
                lock={lock}
                disabled={() => done.current}
                resetKey={`${idx}-${loaded}`}
                onStart={() => api.reportInteraction()}
                onTap={() => void api.sayPromptWithItem(PROMPT_COUNT_REF, round.target)}
                onDrop={loadOne}
                qaId={QA && !full ? 'target-correct' : undefined}
                qaData={QA ? { k: `${idx}-${loaded}` } : undefined}
              >
                <View style={[styles.crate, { width: crate, height: crate }]}>
                  <Image source={assets.image(params.cargo)} style={{ width: crate - 22, height: crate - 22 }} resizeMode="contain" />
                </View>
              </DragActor>
            </>
          ) : (
            round.choices.map((item, i) =>
              picked?.id === item.id ? null : (
                <DragActor
                  key={`${idx}-${item.id}`}
                  id={item.id}
                  viewRef={refFor(item.id)}
                  home={homes[i]}
                  width={crate}
                  height={crate}
                  zones={[dropZone]}
                  radius={Math.max(110, wagonW * 0.45)}
                  lock={lock}
                  disabled={() => done.current}
                  onStart={() => api.reportInteraction()}
                  onTap={() => void api.sayItem(item)}
                  onDrop={() => loadWord(item)}
                  qaId={QA && !full && item.id === round.target.id ? 'target-correct' : undefined}
                  qaData={QA ? { r: idx } : undefined}
                  testID={`cargo-${item.id}`}
                >
                  <Wiggle trigger={miss}>
                    <Face item={item} size={crate} />
                  </Wiggle>
                </DragActor>
              ),
            )
          )}
          {full && <Burst x={dropZone.x} y={dropZone.y} />}
        </>
      )}
    </View>
  );
}

export const trainLoadGame: GameDefinition<TrainParams> = defineLegacyGame({
  type: 'train-load',
  paramsSchema,
  slots: ['G3'],
  estimatedSeconds: 80,
  itemRules: { min: 2, max: 10, kinds: ['word', 'number'] },
  Component: TrainLoad,
});
registerGame(trainLoadGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  load: { position: 'absolute', flexDirection: 'row', flexWrap: 'wrap-reverse', justifyContent: 'center', gap: 4 },
  chip: { borderRadius: 12, borderWidth: 3, borderStyle: 'dashed', borderColor: theme.colors.primary, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' },
  chipOn: { borderStyle: 'solid', borderColor: theme.colors.accent, backgroundColor: theme.colors.white },
  goal: { position: 'absolute', top: 6, right: 10 },
  // Chữ số vẫn ≥ 160sp; bóp khoảng đệm dòng của phông để biển không cao quá khoảng trống phía trên toa.
  goalGlyph: { lineHeight: 150, includeFontPadding: false, textAlignVertical: 'center' },
  crate: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFE8C2', borderRadius: theme.radius, borderWidth: 5, borderColor: '#C98A5A' },
});
