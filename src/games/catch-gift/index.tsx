import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import type { ViewHandle } from '../../core/guidance';
import { QA, qaTargetIds } from '../../core/qa';
import { BigTouchable, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { playableItems } from '../engine/ItemSprite';
import { Actor, Backdrop, Burst, DragActor, Face, spread, useListenRounds, useStage, Wiggle, Zone } from '../engine/scene';

export const paramsSchema = z.object({
  choices: z.union([z.literal(2), z.literal(3)]).default(3),
  rounds: z.number().int().min(1).max(4).default(3),
});
export type CatchGiftParams = z.infer<typeof paramsSchema>;

export const PROMPT_REF = 'vi/prompt-catch-gift';
/** Quà rơi chậm trong ngần này rồi lơ lửng chờ bé (không bao giờ rơi mất). */
export const FALL_MS = 3600;
/** Phần tán dù nhô lên trên ô quà, theo cỡ ô. */
const CHUTE_OVER = 0.45;
/** Biên độ quà nhấp nhô khi lơ lửng (dp). */
export const BOB = 8;

/**
 * Bố cục: hàng quà ở trên, giỏ ở dưới. Vùng chạm của quà (kể cả lúc nhấp nhô xuống thấp nhất) và của giỏ
 * cách nhau ≥ khoảng cách chạm tối thiểu, nếu không chạm vào đáy quà sẽ trúng giỏ.
 */
export function catchLayout(width: number, height: number, n: number) {
  const basket = Math.round(Math.max(theme.touch.min, Math.min(130, height * 0.32)));
  const size = Math.max(
    theme.touch.min,
    Math.min(150, Math.floor(width / n - theme.touch.gap), Math.floor((height - basket - theme.touch.gap - BOB - 8) / (1 + CHUTE_OVER))),
  );
  // Quà lơ lửng ở nửa trên, lệch phải khỏi nút nhà; chừa chỗ cho tán dù phía trên.
  const spots = spread(n, width * 0.2, width * 0.98, size * (0.5 + CHUTE_OVER) + 4);
  const home = { x: width * 0.5, y: height - basket / 2 - 4 };
  return { basket, size, spots, home };
}
const PARACHUTE = require('../../../assets/images/ui/parachute-gift.webp');
const BASKET = require('../../../assets/images/ui/basket.webp');

/**
 * Hứng quà: quà buộc dù rơi chậm rồi lơ lửng; bé kéo giỏ tới đúng món được đọc tên (chạm thẳng vào quà cũng được).
 * Món sai không mất gì, giỏ trượt về.
 */
export function CatchGift({ lesson, params, api, startRound }: GameProps<CatchGiftParams>) {
  const items = useMemo(() => playableItems(lesson.items), [lesson.items]);
  const { idx, round, picked, missed, pick, refFor } = useListenRounds({ api, items, rounds: params.rounds, choices: params.choices, promptRef: PROMPT_REF, startRound, afterMs: 400 });
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const lock = useRef<string | null>(null);
  const basketRef = useRef<ViewHandle | null>(null);
  const [caughtAt, setCaughtAt] = useState<number | null>(null);
  useEffect(() => setCaughtAt(null), [idx]);

  const n = round?.choices.length ?? 1;
  const { basket, size, spots, home } = catchLayout(stage.width, stage.height, n);
  const ids = QA && round ? qaTargetIds(round.choices.map((c) => c.id === round.target.id)) : [];

  const choose = async (item: LearningItem, i: number) => {
    const ok = await pick(item);
    if (ok) setCaughtAt(i);
    return ok;
  };

  return (
    <View style={styles.root} testID="catch-gift" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind="sky" width={stage.width} height={stage.height} />}
      {stage.ready &&
        round?.choices.map((item, i) => (
          <React.Fragment key={`${idx}-${item.id}`}>
            <Zone at={spots[i]} width={size} height={size} qaId={QA && !picked ? (item.id === round.target.id ? 'target-zone-correct' : `target-zone-${ids[i]?.replace('target-', '')}`) : undefined} />
            <Actor
              x={spots[i].x}
              y={spots[i].y}
              width={size}
              height={size}
              motion={{ kind: 'descend', from: size, durationMs: FALL_MS + i * 400, ampY: BOB, periodMs: 3600, phase: i * 1.7 }}
              isTarget={item.id === round.target.id}
              viewRef={refFor(item.id)}
            >
              <Wiggle trigger={missed?.id === item.id ? missed.n : 0}>
                <BigTouchable testID={`gift-${item.id}`} onPress={() => void choose(item, i)} style={[styles.hit, { width: size, height: size, opacity: picked === item.id ? 0.25 : 1 }]}>
                  <Image source={PARACHUTE} style={[styles.chute, { width: size * 1.3, height: size * 1.3, top: -size * CHUTE_OVER }]} resizeMode="contain" />
                  <View style={[styles.sign, { width: size * 0.74, height: size * 0.74, marginTop: size * 0.22 }]}>
                    <Face item={item} size={Math.round(size * 0.66)} card={false} highlight={speakingId === item.id} />
                  </View>
                </BigTouchable>
              </Wiggle>
            </Actor>
          </React.Fragment>
        ))}
      {stage.ready && round && (
        <DragActor
          id="basket"
          viewRef={basketRef}
          home={home}
          width={basket}
          height={basket}
          zones={spots}
          radius={Math.max(100, size * 0.8)}
          lock={lock}
          disabled={() => !!picked}
          resetKey={idx}
          onStart={() => api.reportInteraction()}
          onDrop={async (z) => choose(round.choices[z], z)}
          qaId={QA && !picked ? 'target-correct' : undefined}
          qaData={QA ? { r: idx } : undefined}
        >
          <Image source={BASKET} style={{ width: basket, height: basket }} resizeMode="contain" />
        </DragActor>
      )}
      {caughtAt !== null && <Burst x={spots[caughtAt].x} y={spots[caughtAt].y} />}
    </View>
  );
}

export const catchGiftGame: GameDefinition<CatchGiftParams> = defineLegacyGame({
  type: 'catch-gift',
  paramsSchema,
  slots: ['G2'],
  estimatedSeconds: 75,
  itemRules: { min: 2, max: 6, kinds: ['word', 'letter', 'number', 'phrase'] },
  Component: CatchGift,
});
registerGame(catchGiftGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  hit: { padding: 0, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  chute: { position: 'absolute' },
  sign: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: theme.radius, borderWidth: 4, borderColor: '#FF7B9C' },
});
