import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import { QA, QaTarget, qaTargetIds } from '../../core/qa';
import { BigTouchable, NAV_CLEAR_TOP, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { playableItems } from '../engine/ItemSprite';
import { Actor, Backdrop, Burst, Face, spread, useListenRounds, useSpringTo, useStage, Wiggle } from '../engine/scene';

export const paramsSchema = z.object({
  choices: z.union([z.literal(2), z.literal(3)]).default(3),
  rounds: z.number().int().min(1).max(4).default(3),
});
export type MolePeekParams = z.infer<typeof paramsSchema>;

export const PROMPT_REF = 'vi/prompt-mole-peek';
export const POP_STAGGER_MS = 220;
/** Thời gian lò xo ló lên gần đứng yên; trước đó chuột còn nằm dưới miệng hang. */
export const SETTLE_MS = 900;
const MOLE = require('../../../assets/images/ui/mole.webp');

function Mole({ item, size, delay, cheer, miss, speaking, onPress, qaId }: {
  item: LearningItem; size: number; delay: number; cheer: boolean; miss: number; speaking: boolean; onPress(): void; qaId?: string;
}) {
  const [up, setUp] = useState(false);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setUp(true), delay);
    const s = setTimeout(() => setSettled(true), delay + SETTLE_MS);
    return () => {
      clearTimeout(t);
      clearTimeout(s);
    };
  }, [delay]);
  const k = useSpringTo(up, { friction: 6, tension: 45 });
  const hop = useSpringTo(cheer, { friction: 3, tension: 90 });
  const lift = k.interpolate({ inputRange: [0, 1], outputRange: [size * 1.3, 0] });
  const jump = hop.interpolate({ inputRange: [0, 1], outputRange: [0, -22] });
  const h = size * 1.5;
  return (
    <View style={{ width: size * 1.1, height: h }}>
      {/* Chuột chũi trồi lên từ miệng hang: phần dưới miệng hang bị cắt. */}
      <View style={styles.window}>
        <Animated.View style={{ transform: [{ translateY: lift }, { translateY: jump }], alignItems: 'center' }}>
          <Wiggle trigger={miss}>
            <BigTouchable testID={`mole-${item.id}`} onPress={onPress} style={[styles.hit, { width: size, height: h - 14 }]}>
              <Image source={MOLE} style={{ width: size * 0.82, height: size * 0.82, marginBottom: -size * 0.2 }} resizeMode="contain" />
              <View style={styles.sign}>
                <Face item={item} size={Math.round(size * 0.7)} card={false} highlight={speaking} />
              </View>
              <QaTarget id={settled ? qaId : undefined} />
            </BigTouchable>
          </Wiggle>
        </Animated.View>
      </View>
      <View pointerEvents="none" style={[styles.hole, { width: size * 1.1, height: size * 0.2, borderRadius: size * 0.1 }]} />
    </View>
  );
}

/** Chuột chũi ú òa: chuột ló đầu cầm thẻ và ĐỨNG CHỜ (không thụt xuống theo giờ); bé chạm đúng con được đọc tên. */
export function MolePeek({ lesson, params, api, startRound }: GameProps<MolePeekParams>) {
  const items = useMemo(() => playableItems(lesson.items), [lesson.items]);
  const { idx, round, picked, missed, pick, refFor } = useListenRounds({ api, items, rounds: params.rounds, choices: params.choices, promptRef: PROMPT_REF, startRound, afterMs: 300 });
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const n = round?.choices.length ?? 1;
  const size = Math.max(
    theme.touch.min,
    Math.min(170, Math.floor(stage.width / n / 1.15), Math.floor((stage.height - NAV_CLEAR_TOP * 0.55) / 1.52)),
  );
  const spots = spread(n, 0, stage.width, stage.height - (size * 1.5) / 2 - 4);
  const ids = QA && round ? qaTargetIds(round.choices.map((c) => c.id === round.target.id)) : [];
  const at = round?.choices.findIndex((c) => c.id === picked) ?? -1;

  return (
    <View style={styles.root} testID="mole-peek" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind="sky" width={stage.width} height={stage.height} />}
      {stage.ready &&
        round?.choices.map((item, i) => (
          <Actor key={`${idx}-${item.id}`} x={spots[i].x} y={spots[i].y} width={size * 1.1} height={size * 1.5} viewRef={refFor(item.id)}>
            <Mole
              item={item}
              size={size}
              delay={i * POP_STAGGER_MS}
              cheer={picked === item.id}
              miss={missed?.id === item.id ? missed.n : 0}
              speaking={speakingId === item.id}
              onPress={() => void pick(item)}
              qaId={picked ? undefined : ids[i]}
            />
          </Actor>
        ))}
      {at >= 0 && <Burst x={spots[at].x} y={spots[at].y - size * 0.4} />}
    </View>
  );
}

export const molePeekGame: GameDefinition<MolePeekParams> = defineLegacyGame({
  type: 'mole-peek',
  paramsSchema,
  slots: ['G2'],
  estimatedSeconds: 75,
  itemRules: { min: 2, max: 6, kinds: ['word', 'letter', 'number', 'phrase'] },
  Component: MolePeek,
});
registerGame(molePeekGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  window: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 14, overflow: 'hidden', alignItems: 'center' },
  hit: { padding: 0, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'flex-end' },
  sign: { alignItems: 'center', justifyContent: 'center', padding: 4, backgroundColor: theme.colors.white, borderRadius: theme.radius, borderWidth: 4, borderColor: '#C98A5A' },
  hole: { position: 'absolute', bottom: 0, backgroundColor: '#6B4A32' },
});
