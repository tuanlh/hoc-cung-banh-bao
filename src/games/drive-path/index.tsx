import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import { QA, qaTargetIds } from '../../core/qa';
import { theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { playableItems } from '../engine/ItemSprite';
import { Backdrop, bezier, Burst, DragActor, Face, Lines, nearestOnPolyline, polylinePath, useListenRounds, useStage, Wiggle, Zone, type Point } from '../engine/scene';

export const paramsSchema = z.object({
  choices: z.union([z.literal(2), z.literal(3)]).default(2),
  rounds: z.number().int().min(1).max(4).default(3),
});
export type DriveParams = z.infer<typeof paramsSchema>;

export const PROMPT_REF = 'vi/prompt-drive-path';
const BUS = require('../../../assets/images/ui/bus.webp');

/** Các đường từ chỗ xe đến từng điểm đích (đường cong lấy mẫu). */
export function roadsTo(start: Point, ends: Point[]): Point[][] {
  return ends.map((e) => bezier(start, { x: start.x + (e.x - start.x) * 0.55, y: start.y }, { x: start.x + (e.x - start.x) * 0.45, y: e.y }, e));
}

/** Điểm gần nhất trên mọi con đường: xe luôn bám đường. */
export function onRoad(p: Point, roads: Point[][]): Point {
  let best = roads[0]?.[0] ?? p;
  let bestD = Infinity;
  for (const r of roads) {
    const q = nearestOnPolyline(p, r);
    if (q.dist < bestD) {
      bestD = q.dist;
      best = { x: q.x, y: q.y };
    }
  }
  return best;
}

/** Lái xe về đích: nghe tên, kéo xe buýt chạy theo đường tới đúng vật. Rẽ nhầm thì xe quay về, không mất gì. */
export function DrivePath({ lesson, params, api, startRound }: GameProps<DriveParams>) {
  const items = useMemo(() => playableItems(lesson.items), [lesson.items]);
  const { idx, round, picked, missed, pick, refFor } = useListenRounds({ api, items, rounds: params.rounds, choices: params.choices, promptRef: PROMPT_REF, startRound, afterMs: 400 });
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const lock = useRef<string | null>(null);
  const [arrived, setArrived] = useState<number | null>(null);
  useEffect(() => setArrived(null), [idx]);

  const n = round?.choices.length ?? 1;
  const dest = Math.max(theme.touch.min, Math.min(150, Math.floor((stage.height - 8) / n) - 8));
  const car = Math.max(theme.touch.min, Math.min(130, Math.floor(stage.height * 0.36)));
  const start = { x: car / 2 + 12, y: stage.height * 0.62 };
  const ends = Array.from({ length: n }, (_, i) => ({ x: stage.width - dest / 2 - 12, y: ((i + 0.5) * stage.height) / n }));
  const roads = roadsTo(start, ends);
  const ids = QA && round ? qaTargetIds(round.choices.map((c) => c.id === round.target.id)) : [];
  // Xe đỗ ngay trước vật đích.
  const parks = ends.map((e) => ({ x: e.x - dest / 2 - car * 0.25, y: e.y }));
  const driveRoads = roadsTo(start, parks);

  return (
    <View style={styles.root} testID="drive-path" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind="meadow" width={stage.width} height={stage.height} />}
      {stage.ready && (
        <Lines
          lines={[
            ...roads.map((r) => ({ d: polylinePath(r), color: '#8D99AE', width: 34 })),
            ...roads.map((r) => ({ d: polylinePath(r), color: '#FFFFFF', width: 4, dash: [14, 14] as [number, number] })),
          ]}
        />
      )}
      {stage.ready &&
        round?.choices.map((item: LearningItem, i) => (
          <Zone key={`${idx}-${item.id}`} ref={refFor(item.id)} at={ends[i]} width={dest} height={dest} testID={`dest-${item.id}`}>
            <Wiggle trigger={missed?.id === item.id ? missed.n : 0}>
              <View style={[styles.sign, { width: dest, height: dest }, picked === item.id && styles.signDone]}>
                <Face item={item} size={dest - 16} card={false} highlight={speakingId === item.id} />
              </View>
            </Wiggle>
          </Zone>
        ))}
      {stage.ready && round && QA && !picked &&
        round.choices.map((item, i) => (
          <Zone key={`qa-${item.id}`} at={parks[i]} width={car * 0.6} height={car * 0.6} qaId={item.id === round.target.id ? 'target-zone-correct' : `target-zone-${ids[i]?.replace('target-', '')}`} />
        ))}
      {stage.ready && round && (
        <DragActor
          id="car"
          home={start}
          width={car}
          height={car}
          zones={parks}
          radius={Math.max(70, dest * 0.6)}
          lock={lock}
          disabled={() => !!picked}
          resetKey={idx}
          constrain={(p) => onRoad(p, driveRoads)}
          onStart={() => api.reportInteraction()}
          onDrop={async (z) => {
            const ok = await pick(round.choices[z]);
            if (ok) setArrived(z);
            return ok;
          }}
          qaId={QA && !picked ? 'target-correct' : undefined}
          qaData={QA ? { r: idx } : undefined}
        >
          <Image source={BUS} style={{ width: car, height: car }} resizeMode="contain" />
        </DragActor>
      )}
      {arrived !== null && <Burst x={ends[arrived].x} y={ends[arrived].y} />}
    </View>
  );
}

export const drivePathGame: GameDefinition<DriveParams> = defineLegacyGame({
  type: 'drive-path',
  paramsSchema,
  slots: ['G2', 'G3'],
  estimatedSeconds: 75,
  itemRules: { min: 2, max: 6, kinds: ['word', 'letter', 'number', 'phrase'] },
  Component: DrivePath,
});
registerGame(drivePathGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  sign: { alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.white, borderRadius: theme.radius, borderWidth: 4, borderColor: '#FFD166' },
  signDone: { borderColor: theme.colors.accent },
});
