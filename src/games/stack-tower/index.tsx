import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import { QA } from '../../core/qa';
import { random } from '../../core/random';
import { ContentLabel, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { Backdrop, Burst, DragActor, shuffled, useAlive, useRefMap, useStage, wait, Wiggle, Zone, type Point } from '../engine/scene';

export const paramsSchema = z.object({ blocks: z.number().int().min(3).max(4).default(4) });
export type TowerParams = z.infer<typeof paramsSchema>;

export const PROMPT_REF = 'vi/prompt-stack-tower';
export const CHEER_PAUSE_MS = 1400;
const COLORS = ['#FF9B9B', '#7FDDD6', '#FFD166', '#C9A6F5'];

/** Thứ tự xếp: số tăng dần / chữ theo bảng chữ cái; nhiều hơn `max` thì lấy đoạn cuối (phần mới học). */
export function towerSequence(items: LearningItem[], max: number): LearningItem[] {
  const key = (i: LearningItem) => (i.kind === 'number' ? String(i.value ?? 0).padStart(3, '0') : (i.letter ?? i.en).toLowerCase());
  return [...items].sort((a, b) => key(a).localeCompare(key(b))).slice(-max);
}

function Block({ item, width, height, color, speaking }: { item: LearningItem; width: number; height: number; color: string; speaking: boolean }) {
  const fontSize = Math.max(40, Math.round(height * 0.55));
  return (
    <View style={[styles.block, { width, height, backgroundColor: color }]}>
      <ContentLabel item={item} field={item.kind === 'letter' ? 'letter' : 'value'} bare highlight={speaking} style={{ fontSize, lineHeight: Math.round(fontSize * 1.28) }} />
    </View>
  );
}

/** Khối vừa đặt lắc lư như thật rồi đứng yên. Tháp không bao giờ đổ. */
function Settled({ children, at, width, height }: { children: React.ReactNode; at: Point; width: number; height: number }) {
  const sway = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(sway, { toValue: 0, friction: 2.5, tension: 90, useNativeDriver: true }).start();
  }, [sway]);
  const rotate = sway.interpolate({ inputRange: [-1, 1], outputRange: ['-9deg', '9deg'] });
  return (
    <Animated.View pointerEvents="none" style={[styles.abs, { left: at.x - width / 2, top: at.y - height / 2, transform: [{ rotate }] }]}>
      {children}
    </Animated.View>
  );
}

/** Xếp tháp: kéo các khối lên tháp theo đúng thứ tự số/chữ cái. Khối sai trượt về chỗ cũ. */
export function StackTower({ lesson, params, api }: GameProps<TowerParams>) {
  const seq = useMemo(() => towerSequence(lesson.items, params.blocks), [lesson.items, params.blocks]);
  const loose = useMemo(() => shuffled(seq, random), [seq]);
  const [level, setLevel] = useState(0);
  const [miss, setMiss] = useState<{ id: string; n: number }>({ id: '', n: 0 });
  const count = useRef(0);
  const lock = useRef<string | null>(null);
  const alive = useAlive();
  const refFor = useRefMap();
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const next = seq[level];
  const finished = seq.length > 0 && level >= seq.length;

  useEffect(() => {
    if (!seq.length) {
      api.complete();
      return;
    }
    void api.say(PROMPT_REF);
    // eslint-disable-next-line
  }, []);
  useEffect(() => {
    if (next) api.setHintTarget(refFor(next.id), undefined, undefined, { itemId: next.id });
    else api.setHintTarget(null);
    // eslint-disable-next-line
  }, [level, seq.length]);

  const bh = Math.max(44, Math.min(78, Math.floor((stage.height - 24) / Math.max(4, seq.length))));
  const bw = Math.round(bh * 1.9);
  const base = { x: stage.width * 0.25, y: stage.height - bh / 2 - 12 };
  const slotAt = (i: number): Point => ({ x: base.x, y: base.y - i * bh });
  const grab = Math.max(theme.touch.min, bh + 20);
  const piece = Math.max(grab, Math.min(120, Math.floor((stage.width * 0.5) / 2 - theme.touch.gap)));
  // Khối rời xếp lưới 2 cột bên phải.
  const homes = loose.map((_, i) => ({
    x: stage.width * 0.62 + (i % 2) * (piece + theme.touch.gap * 1.5),
    y: stage.height * 0.3 + Math.floor(i / 2) * (grab + theme.touch.gap),
  }));

  const place = async (item: LearningItem): Promise<boolean> => {
    if (count.current >= seq.length) return false;
    if (item.id !== seq[count.current].id) {
      setMiss((m) => ({ id: item.id, n: m.n + 1 }));
      await api.reportAnswer(false, item);
      return false;
    }
    count.current += 1;
    setLevel(count.current);
    api.say('sfx/tap', { channel: 'sfx' });
    const spoken = api.sayItem(item);
    if (count.current < seq.length) return false;
    void (async () => {
      await spoken;
      if (!alive.current) return;
      await api.reportAnswer(true, item);
      // Đọc lại cả tháp từ dưới lên.
      for (const it of seq) {
        if (!alive.current) return;
        await api.sayItem(it);
      }
      await wait(CHEER_PAUSE_MS);
      if (!alive.current) return;
      api.turnFinished();
      api.complete();
    })();
    return false;
  };

  const placed = (id: string) => seq.slice(0, level).some((s) => s.id === id);
  return (
    <View style={styles.root} testID="stack-tower" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind="sky" width={stage.width} height={stage.height} />}
      {stage.ready && (
        <>
          <View pointerEvents="none" style={[styles.ground, { left: base.x - bw * 0.8, top: base.y + bh / 2, width: bw * 1.6 }]} />
          {!finished && (
            <Zone at={slotAt(level)} width={bw} height={bh} testID={`tower-slot-${level}`} qaId={QA ? 'target-zone-correct' : undefined} style={styles.slot} />
          )}
          {seq.slice(0, level).map((it, i) => (
            <Settled key={it.id} at={slotAt(i)} width={bw} height={bh}>
              <Block item={it} width={bw} height={bh} color={COLORS[i % COLORS.length]} speaking={speakingId === it.id} />
            </Settled>
          ))}
          {loose.map((it, i) =>
            placed(it.id) ? null : (
              <DragActor
                key={it.id}
                id={it.id}
                viewRef={refFor(it.id)}
                home={homes[i]}
                width={piece}
                height={grab}
                zones={[slotAt(level)]}
                radius={Math.max(120, bw * 0.9)}
                lock={lock}
                onStart={() => api.reportInteraction()}
                onTap={() => void api.sayItem(it)}
                onDrop={() => place(it)}
                qaId={QA && next?.id === it.id ? 'target-correct' : undefined}
                qaData={QA ? { k: level } : undefined}
                testID={`block-${it.id}`}
              >
                <Wiggle trigger={miss.id === it.id ? miss.n : 0}>
                  <Block item={it} width={piece} height={bh} color={COLORS[seq.indexOf(it) % COLORS.length]} speaking={speakingId === it.id} />
                </Wiggle>
              </DragActor>
            ),
          )}
          {finished && <Burst x={base.x} y={slotAt(seq.length - 1).y} />}
        </>
      )}
    </View>
  );
}

export const stackTowerGame: GameDefinition<TowerParams> = defineLegacyGame({
  type: 'stack-tower',
  paramsSchema,
  slots: ['G3'],
  estimatedSeconds: 70,
  itemRules: { min: 3, max: 10, kinds: ['number', 'letter'] },
  Component: StackTower,
});
registerGame(stackTowerGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  abs: { position: 'absolute' },
  block: { alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 4, borderColor: 'rgba(255,255,255,0.85)', elevation: 3 },
  slot: { borderWidth: 4, borderStyle: 'dashed', borderColor: theme.colors.primary, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.45)' },
  ground: { position: 'absolute', height: 12, borderRadius: 6, backgroundColor: '#8B6B4A' },
});
