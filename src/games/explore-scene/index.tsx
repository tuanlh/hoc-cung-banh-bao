import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import { QA, QaTarget } from '../../core/qa';
import { BigTouchable, ContentLabel, NAV_CLEAR_TOP, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite, playableItems } from '../engine/ItemSprite';
import { Actor, Burst, SceneImage, useAlive, useRefMap, useStage, wait, type Point } from '../engine/scene';

export const SCENES = {
  park: require('../../../assets/backgrounds/scene-park.webp'),
  farm: require('../../../assets/backgrounds/scene-farm.webp'),
  kitchen: require('../../../assets/backgrounds/scene-kitchen.webp'),
  playroom: require('../../../assets/backgrounds/scene-playroom.webp'),
} as const;

export const paramsSchema = z.object({ scene: z.enum(['park', 'farm', 'kitchen', 'playroom']).default('park') });
export type ExploreParams = z.infer<typeof paramsSchema>;

export const DONE_PAUSE_MS = 1200;
const LABEL_H = 76;

/** Vị trí chuẩn hoá (0..1) của vật trong cảnh theo số vật; so le hai tầng, tránh góc nút nhà. */
const SPOTS: Record<number, [number, number][]> = {
  1: [[0.5, 0.55]],
  2: [[0.3, 0.55], [0.7, 0.55]],
  3: [[0.22, 0.6], [0.52, 0.34], [0.8, 0.6]],
  4: [[0.16, 0.66], [0.4, 0.34], [0.62, 0.66], [0.85, 0.34]],
  5: [[0.12, 0.68], [0.31, 0.32], [0.5, 0.68], [0.69, 0.32], [0.88, 0.68]],
  6: [[0.11, 0.7], [0.27, 0.3], [0.43, 0.7], [0.59, 0.3], [0.75, 0.7], [0.9, 0.3]],
};

export function sceneSpots(n: number, width: number, height: number): Point[] {
  const top = NAV_CLEAR_TOP * 0.5;
  return (SPOTS[Math.min(6, Math.max(1, n))] ?? []).map(([x, y]) => ({ x: x * width, y: top + y * (height - top - LABEL_H * 0.5) }));
}

/** Nhãn nằm dưới vật; không đủ chỗ thì đưa lên trên vật để không bị cắt. */
export const labelTop = (y: number, size: number, height: number) =>
  y + size / 2 + LABEL_H <= height ? y + size / 2 : y - size / 2 - LABEL_H;

function Thing({ item, size, found, jump, onPress, qaId }: { item: LearningItem; size: number; found: boolean; jump: number; onPress(): void; qaId?: string }) {
  const hop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!jump) return;
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.spring(hop, { toValue: 0, friction: 3, tension: 120, useNativeDriver: true }),
    ]).start();
  }, [jump, hop]);
  const y = hop.interpolate({ inputRange: [0, 1], outputRange: [0, -30] });
  const s = hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] });
  return (
    <Animated.View style={{ transform: [{ translateY: y }, { scale: s }] }}>
      <BigTouchable testID={`explore-${item.id}`} onPress={onPress} style={[styles.hit, { width: size, height: size }]}>
        <View style={[styles.glow, { width: size * 0.94, height: size * 0.94, borderRadius: size / 2 }, found && styles.found]}>
          <ItemSprite item={item} size={size * 0.94} bare />
        </View>
        <QaTarget id={qaId} />
      </BigTouchable>
    </Animated.View>
  );
}

/** Khám phá cảnh: các vật sống động trong một cảnh thật; chạm vào thì vật nảy lên và được đọc tên. Không có đúng/sai. */
export function ExploreScene({ lesson, params, api }: GameProps<ExploreParams>) {
  const items = useMemo(() => playableItems(lesson.items).slice(0, 6), [lesson.items]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [tapped, setTapped] = useState<{ id: string; n: number } | null>(null);
  const seen = useRef(new Set<string>());
  const leaving = useRef(false);
  const alive = useAlive();
  const refFor = useRefMap();
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const next = items.find((i) => !found.has(i.id));

  useEffect(() => {
    if (!items.length) api.complete();
    // eslint-disable-next-line
  }, []);
  useEffect(() => {
    api.setHintTarget(next ? refFor(next.id) : null, undefined, undefined, next ? { itemId: next.id } : undefined);
    // eslint-disable-next-line
  }, [next?.id]);

  const spots = sceneSpots(items.length, stage.width, stage.height);
  const size = Math.max(theme.touch.min, Math.min(150, Math.floor(stage.width / Math.max(3, items.length * 0.85) - 12), Math.floor(stage.height * 0.4)));

  const tap = async (item: LearningItem) => {
    api.reportInteraction();
    setTapped((t) => ({ id: item.id, n: (t?.n ?? 0) + 1 }));
    api.say('sfx/pop', { channel: 'sfx' });
    seen.current.add(item.id);
    setFound(new Set(seen.current));
    const spoken = api.sayItem(item);
    if (leaving.current || seen.current.size < items.length) return;
    leaving.current = true;
    await spoken;
    await wait(DONE_PAUSE_MS);
    if (!alive.current) return;
    api.turnFinished();
    api.complete();
  };

  const at = items.findIndex((i) => i.id === tapped?.id);
  const label = at >= 0 ? items[at] : undefined;
  const labelW = size + 40;
  return (
    <View style={styles.root} testID="explore-scene" onLayout={stage.onLayout}>
      <SceneImage source={SCENES[params.scene]} testID={`explore-bg-${params.scene}`} />
      {stage.ready &&
        items.map((item, i) => (
          <Actor
            key={item.id}
            x={spots[i].x}
            y={spots[i].y}
            width={size}
            height={size}
            viewRef={refFor(item.id)}
            isTarget={next?.id === item.id}
            motion={{ kind: 'bob', ampX: 6, ampY: 7, periodMs: 3200 + i * 310, phase: i * 1.9, tilt: 3 }}
          >
            <Thing item={item} size={size} found={found.has(item.id)} jump={tapped?.id === item.id ? tapped.n : 0} onPress={() => void tap(item)} qaId={QA && next?.id === item.id ? 'target-correct' : undefined} />
          </Actor>
        ))}
      {stage.ready && label && (
        <View pointerEvents="none" style={[styles.label, { left: Math.min(Math.max(0, spots[at].x - labelW / 2), stage.width - labelW), top: labelTop(spots[at].y, size, stage.height), width: labelW }]}>
          <ContentLabel key={label.id} item={label} fitWidth={labelW} highlight={speakingId === label.id} style={styles.word} />
        </View>
      )}
      {stage.ready && at >= 0 && tapped && <Burst key={tapped.n} x={spots[at].x} y={spots[at].y} />}
    </View>
  );
}

export const exploreSceneGame: GameDefinition<ExploreParams> = defineLegacyGame({
  type: 'explore-scene',
  paramsSchema,
  slots: ['G1'],
  estimatedSeconds: 60,
  itemRules: { min: 2, max: 6, kinds: ['word', 'phrase'] },
  Component: ExploreScene,
});
registerGame(exploreSceneGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  hit: { padding: 0, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  glow: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.55)', borderWidth: 4, borderColor: 'transparent' },
  found: { borderColor: theme.colors.accent, backgroundColor: 'rgba(255,255,255,0.8)' },
  label: { position: 'absolute', alignItems: 'center' },
  word: { fontSize: 48, lineHeight: 62 },
});
