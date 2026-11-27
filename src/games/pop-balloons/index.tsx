import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import { hasMasteryData, prioritizeItemsForReview, useProgress } from '../../core/progress';
import { QA, QaTarget, qaTargetIds } from '../../core/qa';
import type { Rect, ViewHandle } from '../../core/guidance';
import { BigTouchable, ContentLabel, NAV_CLEAR_TOP, NAV_RESERVE, theme, useScreenMetrics, type ScreenMetrics } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite, playableItems } from '../engine/ItemSprite';
import { clampStartRound } from '../engine/types';
import { Backdrop, Burst, useStage, type BackdropKind, type Point } from '../engine/scene';

export const MAX_ON_SCREEN = 4;
export const paramsSchema = z.object({
  balloons: z.number().int().min(3).max(5).default(3),
  maxOnScreen: z.number().int().min(1).max(MAX_ON_SCREEN).default(3),
  rounds: z.number().int().min(1).max(5).default(3),
  speed: z.literal('slow').default('slow'),
  skin: z.enum(['balloon', 'bubble', 'lantern']).default('balloon'),
});
export type PopParams = z.infer<typeof paramsSchema>;

/** Màu pastel đủ sáng để chữ màu mực in trên thân bóng vẫn rõ. */
const COLORS = ['#FF9B9B', '#7FDDD6', '#FFD166', '#C9A6F5', '#9ED9B3'];
export const RISE_MS = 14000; // bóng bay chậm

export type PopSkin = PopParams['skin'];
/** Đổi áo (spec 003): cùng cách chơi, khác nền và hình vật để bé thấy mới. */
export const SKIN_BACKDROP: Record<PopSkin, BackdropKind | null> = { balloon: null, bubble: 'underwater', lantern: 'night' };
const LANTERN_CAP = '#B7791F';

/** Số bóng hiện cùng lúc: không vượt maxOnScreen, không vượt 4, không vượt số mục. */
export function balloonCount(params: { balloons: number; maxOnScreen: number }, available: number): number {
  return Math.max(1, Math.min(params.balloons, params.maxOnScreen, MAX_ON_SCREEN, available));
}

/** Chữ cái/số: chữ in sẵn trên bóng (≥ 160sp); từ vựng: hình trên bóng, chữ hiện sau khi nổ. */
const isGlyph = (it: LearningItem) => it.kind === 'letter' || it.kind === 'number';

type Metrics = Pick<ScreenMetrics, 'width' | 'height' | 'margin' | 'contentWidth' | 'contentHeight'>;
const BOUNCE = 0.08; // biên độ nảy = ±BOUNCE × bw
const STRING = 0.2; // chiều dài dây = STRING × bw
/** Chiều cao tối đa bóng chiếm (thân + mút + dây + nảy hai phía + nghiêng ±8°), tính theo bw: bóng không được tràn đáy màn. */
const HEIGHT_SPAN = 1.8;

/** Chiều cao cả quả bóng (thân + mút + dây) và biên độ nảy, theo bw. */
const balloonHeight = (bw: number) => Math.round(bw * 1.24) + Math.max(6, Math.round(bw * 0.08)) + Math.round(bw * STRING);

/** Vùng cụm nút home/back (toạ độ màn hình) cộng hitSlop và khoảng cách an toàn 24dp: bóng không được vào. */
export function balloonNavZone(m: Metrics) {
  return { right: NAV_RESERVE + 24, bottom: m.margin.top + NAV_CLEAR_TOP };
}

/** Hộp bao từng bóng (toạ độ màn hình) khi nảy CAO NHẤT (đỉnh = vị trí nghỉ - biên độ), hàng căn giữa vùng [left, W - lề phải]. */
export function balloonPeakBoxes(m: Metrics, count: number, bw: number, inset: number): Rect[] {
  const rowW = count * bw + (count - 1) * theme.touch.gap;
  const left = m.margin.left + inset;
  const avail = m.width - m.margin.right - left;
  const x0 = left + (avail - rowW) / 2;
  const h = balloonHeight(bw);
  const y = m.margin.top + (m.contentHeight - h) / 2 - Math.round(bw * BOUNCE);
  return Array.from({ length: count }, (_, i) => ({ x: x0 + i * (bw + theme.touch.gap), y, width: bw, height: h + 2 * Math.round(bw * BOUNCE) }));
}

/**
 * Cỡ bóng + lề trái thêm (`inset`). Mặc định hàng căn giữa toàn vùng nội dung; nếu bóng đầu (kể cả đỉnh nảy) chạm vùng nav
 * thì dồn cả hàng sang phải khỏi vùng nav (co bóng cho vừa, không dưới vùng chạm tối thiểu).
 */
export function balloonLayout(m: Metrics, count: number, glyphMode: boolean): { bw: number; inset: number } {
  const size = (avail: number) =>
    Math.max(theme.touch.min, Math.min(glyphMode ? 240 : 170, Math.floor((m.contentHeight - 8) / HEIGHT_SPAN), Math.floor((avail - (count - 1) * theme.touch.gap) / count)));
  const bw0 = size(m.contentWidth);
  const nav = balloonNavZone(m);
  const hits = (bw: number, inset: number) => balloonPeakBoxes(m, count, bw, inset).some((b) => b.x < nav.right && b.y < nav.bottom);
  if (!hits(bw0, 0)) return { bw: bw0, inset: 0 };
  const inset = Math.max(0, nav.right - m.margin.left);
  return { bw: size(m.contentWidth - inset), inset };
}

/** Thân vật theo áo: bóng bay (oval + nút + dây), bong bóng nước (tròn trong), đèn lồng (nắp + tua). */
function bodyStyle(skin: PopSkin, color: string, bw: number) {
  if (skin === 'bubble') return { backgroundColor: 'rgba(255,255,255,0.82)', borderWidth: 6, borderColor: color, borderRadius: bw / 2 };
  if (skin === 'lantern') return { backgroundColor: color, borderRadius: bw * 0.28, borderTopWidth: 10, borderBottomWidth: 10, borderColor: LANTERN_CAP };
  return {
    backgroundColor: color,
    borderTopLeftRadius: bw / 2, borderTopRightRadius: bw / 2,
    borderBottomLeftRadius: bw * 0.42, borderBottomRightRadius: bw * 0.42,
  };
}

function Balloon({
  item, color, delay, onPop, forwardRef, index, bw, qaId, skin,
}: {
  skin: PopSkin;
  qaId?: string;
  /** Chiều rộng bóng (cao = 1.24 × rộng). */
  bw: number;
  item: LearningItem;
  color: string;
  delay: number;
  onPop(): void;
  forwardRef: React.RefObject<ViewHandle | null>;
  index: number;
}) {
  const rise = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(rise, { toValue: 1, duration: RISE_MS, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(rise, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    const sway = Animated.loop(
      Animated.sequence([
        Animated.timing(wobble, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(wobble, { toValue: -1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    sway.start();
    return () => {
      loop.stop();
      sway.stop();
    };
  }, [rise, wobble, delay]);
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [Math.round(bw * BOUNCE), -Math.round(bw * BOUNCE)] }); // dao động nhẹ quanh vị trí
  const rotate = wobble.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] });
  void index;
  const bodyH = Math.round(bw * 1.24);
  const knot = Math.max(6, Math.round(bw * 0.08));
  const string = Math.round(bw * STRING);
  return (
    <Animated.View ref={forwardRef} collapsable={false} style={{ transform: [{ translateY }, { rotate }] }}>
      <BigTouchable
        testID={`balloon-${item.id}`}
        onPress={onPop}
        style={{ width: bw, height: Math.round(bw * 1.24) + knot + string, backgroundColor: 'transparent', justifyContent: 'flex-start' }}
      >
        {/* Thân quả bóng: oval hơi nhọn đáy (borderBottomRadius nhỏ hơn) */}
        <View
          testID={`skin-${skin}`}
          style={[
            { width: bw, height: skin === 'bubble' ? bw : bodyH, alignItems: 'center', justifyContent: 'center' },
            bodyStyle(skin, color, bw),
          ]}
        >
          {isGlyph(item) ? (
            <ContentLabel item={item} bare />
          ) : (
            <ItemSprite item={item} size={Math.round(bw * 0.82)} bare />
          )}
          {/* Vệt highlight bóng */}
          <View style={{ position: 'absolute', top: bw * 0.1, left: bw * 0.14, width: bw * 0.16, height: bw * 0.3, borderRadius: bw * 0.1, backgroundColor: 'rgba(255,255,255,0.55)', transform: [{ rotate: '25deg' }] }} />
        </View>
        {skin === 'lantern' && <View style={{ width: bw * 0.1, height: knot + string, backgroundColor: LANTERN_CAP, borderBottomLeftRadius: bw * 0.05, borderBottomRightRadius: bw * 0.05 }} />}
        {skin === 'balloon' && (
        <>
        {/* Mút thắt hình tam giác nhỏ ở đáy */}
        <View style={{ width: 0, height: 0, borderLeftWidth: bw * 0.07, borderRightWidth: bw * 0.07, borderBottomWidth: knot, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color }} />
        {/* Dây cong mảnh */}
        <View style={{ width: bw * 0.12, height: string, borderRightWidth: 2, borderBottomRightRadius: bw * 0.1, borderColor: 'rgba(90,90,90,0.6)', marginLeft: bw * 0.04 }} />
        </>
        )}
        <QaTarget id={qaId} />
      </BigTouchable>
    </Animated.View>
  );
}

export function PopBalloons({ lesson, params, api, startRound }: GameProps<PopParams>) {
  const initialMastery = useMemo(() => useProgress.getState?.().itemMastery ?? {}, []);
  const items = useMemo(() => {
    const playable = playableItems(lesson.items);
    return hasMasteryData(initialMastery) ? prioritizeItemsForReview(playable, initialMastery) : playable;
  }, [lesson.items, initialMastery]);
  const count = balloonCount(params, items.length);
  const metrics = useScreenMetrics();
  // Bóng + biên độ lắc dọc phải vừa chiều cao; rộng vừa hàng `count` bóng.
  const glyphMode = items.length > 0 && items.every(isGlyph);
  const { bw, inset } = balloonLayout(metrics, count, glyphMode);
  const [round, setRound] = useState(() => clampStartRound(startRound, params.rounds));
  const [popped, setPopped] = useState<string | null>(null);
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const lockedRef = useRef(false); // chặn đa chạm cùng khung hình (state popped chưa kịp cập nhật)
  const alive = useRef(true);
  const refs = useRef<Record<string, React.RefObject<ViewHandle | null>>>({});
  const refFor = (id: string) => (refs.current[id] ??= React.createRef<ViewHandle>());

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const target = items[round % Math.max(items.length, 1)];
  const shown = useMemo(() => {
    if (!target) return [];
    const others = items.filter((i) => i.id !== target.id).slice(round % Math.max(1, items.length - 1)).concat(items.filter((i) => i.id !== target.id)).slice(0, count - 1);
    return [target, ...others].sort((a, b) => a.id.localeCompare(b.id));
  }, [items, target, count, round]);

  useEffect(() => {
    if (!target) return api.complete();
    let active = true;
    setPopped(null);
    lockedRef.current = false;
    api.setHintTarget(refFor(target.id), lesson.script.prompt, undefined, { itemId: target.id });
    (async () => {
      if (lesson.script.prompt) await api.say(lesson.script.prompt);
      if (!active || !alive.current) return;
      await api.sayItem(target);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line
  }, [round]);

  const onPop = async (item: LearningItem) => {
    if (popped || lockedRef.current) return;
    api.reportInteraction();
    if (item.id !== target.id) return void (await api.reportAnswer(false, item));
    lockedRef.current = true;
    setPopped(item.id);
    await api.reportAnswer(true, item);
    if (!alive.current) return;
    await api.sayItem(item);
    if (!alive.current) return;
    api.turnFinished();
    if (round + 1 >= params.rounds || api.shouldWrapUp) api.complete();
    else setRound(round + 1);
  };

  const qaIds = QA ? qaTargetIds(shown.map((s) => s.id === target?.id)) : [];
  const backdrop = SKIN_BACKDROP[params.skin];
  // Hạt nổ tại chỗ vật vừa nổ (đo vị trí từng cột trong hàng).
  const spots = useRef<Record<string, Point>>({});
  const burstAt = popped ? spots.current[popped] : undefined;
  return (
    <View style={[styles.row, inset > 0 && { paddingLeft: inset }]} testID="pop-balloons" onLayout={stage.onLayout}>
      {backdrop && stage.ready && <Backdrop kind={backdrop} width={stage.width} height={stage.height} />}
      {shown.map((item, i) =>
        popped === item.id ? (
          <View key={`${round}-${item.id}-popped`} style={styles.poppedWrap} testID={`popped-${item.id}`}>
            <View style={[styles.popDot, { backgroundColor: COLORS[i % COLORS.length], top: -18, left: -12 }]} pointerEvents="none" />
            <View style={[styles.popDot, { backgroundColor: COLORS[(i + 1) % COLORS.length], top: -16, right: -12 }]} pointerEvents="none" />
            <View style={[styles.popDot, { backgroundColor: COLORS[(i + 2) % COLORS.length], bottom: -16, left: 6 }]} pointerEvents="none" />
            {!isGlyph(item) && <ContentLabel item={item} highlight={speakingId === item.id} />}
          </View>
        ) : (
          <View
            key={`${round}-${item.id}`}
            onLayout={(e) => {
              const { x, y, width, height } = e.nativeEvent.layout;
              spots.current[item.id] = { x: x + width / 2, y: y + height / 2 };
            }}
          >
            <Balloon item={item} skin={params.skin} color={COLORS[i % COLORS.length]} delay={i * 700} index={i} bw={bw} qaId={qaIds[i]} forwardRef={refFor(item.id)} onPop={() => onPop(item)} />
          </View>
        ),
      )}
      {burstAt && <Burst key={`${round}-${popped}`} x={burstAt.x} y={burstAt.y} />}
    </View>
  );
}

export const popBalloonsGame: GameDefinition<PopParams> = defineLegacyGame({
  type: 'pop-balloons',
  paramsSchema,
  slots: ['G2'],
  estimatedSeconds: 75,
  itemRules: { min: 2, max: 6, kinds: ['word', 'letter', 'number', 'phrase'] },
  Component: PopBalloons,
});
registerGame(popBalloonsGame);

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.touch.gap },
  poppedWrap: { alignItems: 'center', justifyContent: 'center', minWidth: 64, minHeight: 48 },
  popDot: { position: 'absolute', width: 12, height: 12, borderRadius: 6 },
});
