import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import { QA, QaTarget } from '../../core/qa';
import { BigTouchable, ContentLabel, NAV_CLEAR_TOP, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { playableItems } from '../engine/ItemSprite';
import { clampStartRound } from '../engine/types';
import { Actor, Backdrop, Burst, Face, isGlyph, spread, useAlive, useRefMap, useSpringTo, useStage, wait } from '../engine/scene';

export const paramsSchema = z.object({ perPage: z.number().int().min(2).max(3).default(3) });
export type PeekabooParams = z.infer<typeof paramsSchema>;

const BUSH = require('../../../assets/images/ui/bush.webp');
const LABEL_H = 76;
/** Dừng sau khi mở hết một trang để bé kịp nhìn. */
export const PAGE_PAUSE_MS = 1200;

export function pageOf<T>(items: T[], perPage: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) pages.push(items.slice(i, i + perPage));
  return pages;
}

function Hideout({ item, open, size, speaking, onPress, qaId }: { item: LearningItem; open: boolean; size: number; speaking: boolean; onPress(): void; qaId?: string }) {
  const k = useSpringTo(open, { friction: 5, tension: 50 });
  const rise = k.interpolate({ inputRange: [0, 1], outputRange: [size * 0.3, 0] });
  const scale = k.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const drop = k.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.62] });
  const shrink = k.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] });
  const hidden = k.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' });
  return (
    <BigTouchable testID={`peek-${item.id}`} onPress={onPress} style={{ padding: 0, backgroundColor: 'transparent', width: size, height: size }}>
      <Animated.View testID={open ? `peek-open-${item.id}` : `peek-closed-${item.id}`} style={{ opacity: hidden, transform: [{ translateY: rise }, { scale }] }}>
        {(!isGlyph(item) || open) && <Face item={item} size={Math.round(size * 0.86)} highlight={speaking} />}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.cover, { transform: [{ translateY: drop }, { scale: shrink }] }]}>
        <Image source={BUSH} style={{ width: size * 1.12, height: size * 1.12 }} resizeMode="contain" />
      </Animated.View>
      <QaTarget id={qaId} />
    </BigTouchable>
  );
}

/** Ú òa: vật trốn sau bụi cây; bé chạm thì vật ló ra và được đọc tên. Mở hết là xong, không có đúng/sai. */
export function Peekaboo({ lesson, params, api, startRound }: GameProps<PeekabooParams>) {
  const items = useMemo(() => playableItems(lesson.items), [lesson.items]);
  const pages = useMemo(() => pageOf(items, params.perPage), [items, params.perPage]);
  const [page, setPage] = useState(() => clampStartRound(startRound, pages.length));
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [burst, setBurst] = useState<{ n: number; x: number; y: number } | null>(null);
  const opened = useRef(new Set<string>());
  const leaving = useRef(false);
  const lastSay = useRef<Promise<void>>(Promise.resolve());
  const alive = useAlive();
  const refFor = useRefMap();
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const current = pages[page] ?? [];
  const nextClosed = current.find((i) => !open.has(i.id));

  useEffect(() => {
    if (!items.length) api.complete();
    // eslint-disable-next-line
  }, []);
  useEffect(() => {
    api.setHintTarget(nextClosed ? refFor(nextClosed.id) : null, undefined, undefined, nextClosed ? { itemId: nextClosed.id } : undefined);
    // eslint-disable-next-line
  }, [nextClosed?.id, page]);

  const size = Math.max(
    theme.touch.min,
    Math.min(200, stage.height - NAV_CLEAR_TOP - LABEL_H, Math.floor(stage.width / Math.max(1, current.length)) - theme.touch.gap),
  );
  const spots = spread(current.length, 0, stage.width, NAV_CLEAR_TOP + (stage.height - NAV_CLEAR_TOP - LABEL_H) / 2);

  const tap = async (item: LearningItem, i: number) => {
    api.reportInteraction();
    const first = !opened.current.has(item.id);
    opened.current.add(item.id);
    if (first) {
      setOpen(new Set(opened.current));
      setBurst((b) => ({ n: (b?.n ?? 0) + 1, x: spots[i].x, y: spots[i].y }));
      api.say('sfx/pop', { channel: 'sfx' });
    }
    lastSay.current = api.sayItem(item, { withPhrase: item.kind === 'letter' });
    if (leaving.current || !current.every((c) => opened.current.has(c.id))) return;
    leaving.current = true;
    await lastSay.current;
    await wait(PAGE_PAUSE_MS);
    if (!alive.current) return;
    api.turnFinished();
    if (page + 1 >= pages.length || api.shouldWrapUp) api.complete();
    else {
      leaving.current = false;
      setBurst(null);
      setPage(page + 1);
    }
  };

  return (
    <View style={styles.root} testID="peekaboo" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind="meadow" width={stage.width} height={stage.height} />}
      {stage.ready &&
        current.map((item, i) => (
          <Actor
            key={`${page}-${item.id}`}
            x={spots[i].x}
            y={spots[i].y}
            width={size}
            height={size}
            viewRef={refFor(item.id)}
            isTarget={nextClosed?.id === item.id}
            motion={open.has(item.id) ? undefined : { kind: 'bob', ampY: 4, periodMs: 2800, phase: i * 2, tilt: 2 }}
          >
            <Hideout item={item} open={open.has(item.id)} size={size} speaking={speakingId === item.id} onPress={() => tap(item, i)} qaId={QA && nextClosed?.id === item.id ? 'target-correct' : undefined} />
          </Actor>
        ))}
      {stage.ready &&
        current.map((item, i) =>
          open.has(item.id) && !isGlyph(item) ? (
            <View key={`label-${item.id}`} pointerEvents="box-none" style={[styles.label, { left: spots[i].x - size / 2 - 10, top: spots[i].y + size / 2 + 4, width: size + 20 }]}>
              {/* Chạm vào chữ cũng đọc lại từ: đây là phần nối dài vùng chạm của chính vật ở trên (cùng một việc), không phải lựa chọn mới. */}
              <Pressable testID={`peek-label-${item.id}`} onPress={() => tap(item, i)} style={{ width: size, alignItems: 'center' }}>
                <ContentLabel item={item} fitWidth={size + 20} highlight={speakingId === item.id} style={styles.word} />
              </Pressable>
            </View>
          ) : null,
        )}
      {burst && <Burst key={burst.n} x={burst.x} y={burst.y} />}
    </View>
  );
}

export const peekabooGame: GameDefinition<PeekabooParams> = defineLegacyGame({
  type: 'peekaboo',
  paramsSchema,
  slots: ['G1'],
  estimatedSeconds: 60,
  itemRules: { min: 2, max: 6, kinds: ['word', 'letter', 'number', 'phrase'] },
  Component: Peekaboo,
});
registerGame(peekabooGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  cover: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', alignItems: 'center' },
  // Cỡ cố định 48sp (từ dài tự co) để nhãn nằm gọn trong LABEL_H, không bị cắt ở mép dưới màn nhỏ.
  word: { fontSize: 48, lineHeight: 62 },
});
