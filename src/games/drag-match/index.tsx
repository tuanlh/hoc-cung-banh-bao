import { QA, QaTarget } from '../../core/qa';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import type { ViewHandle } from '../../core/guidance';
import { ContentLabel, NAV_RESERVE, theme, toStage } from '../../core/ui-kit';
import { fitDragSize } from './layoutSize';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite, playableItems } from '../engine/ItemSprite';

export const paramsSchema = z.object({
  target: z.enum(['basket', 'shadow', 'home']).default('home'),
  snapRadiusDp: z.number().min(80).default(100),
});
export type DragMatchParams = z.infer<typeof paramsSchema>;

export interface Point {
  x: number;
  y: number;
}
export const SIZE = 150;
/** Chừa chỗ cho nút nhà + quay lại (kèm hitSlop và khoảng cách 24dp) ở góc trên trái cho hàng vật phía trên. */
export const HOME_BUTTON_RESERVE = NAV_RESERVE;
/** Hàng vật bắt đầu cách đỉnh nội dung 12dp (đỉnh tuyệt đối 40dp, cách dải sao ≥19dp: vòng gợi ý không đè sao). */
export const DRAG_TOP = 12;
/** Cỡ vật kéo tối đa (≥ 96dp vùng chạm; 120 để n=4 còn khoảng cách ≥ 24dp). */
export const DRAG_MAX = 120;
/** Dải chừa riêng dưới ô thả cho nhãn sau khi ghép đúng (nhãn không phủ lên hình). */
export const LABEL_STRIP = 36;
/** Cỡ chữ nhãn sau ghép (QUYẾT ĐỊNH NGƯỜI DÙNG 2026-11-22: nhỏ, một dòng; co thêm bằng adjustsFontSizeToFit). */
export const LABEL_FONT = 24;
/** Tâm Y các ô thả: chừa LABEL_STRIP dưới đáy ô. */
export function zoneCenterY(height: number, sz: number): number {
  return Math.max(height - LABEL_STRIP - sz / 2, sz * 1.5);
}

/** Tâm các ô xếp hàng ngang đều nhau trong chiều rộng `width` ở độ cao `y`. */
export function layoutRow(n: number, width: number, y: number, x0 = 0): Point[] {
  const slot = (width - x0) / n;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + slot * i + slot / 2, y }));
}

/** Trả về index vùng thả gần nhất nằm trong bán kính snap, hoặc -1. */
export function snapTarget(drop: Point, zones: Point[], radius: number): number {
  let best = -1;
  let bestD = Infinity;
  zones.forEach((z, i) => {
    const d = Math.hypot(z.x - drop.x, z.y - drop.y);
    if (d <= radius && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

function Draggable({
  item, home, zones, radius, onDrop, onStart, isDone, placed, forwardRef, size, dragLock, qaId,
}: {
  /** Khoá dùng chung: tại một thời điểm chỉ một vật được kéo (đa chạm). */
  dragLock: React.MutableRefObject<string | null>;
  size: number;
  item: LearningItem;
  home: Point;
  zones: Point[];
  radius: number;
  onDrop(zoneIndex: number): Promise<boolean>;
  onStart?(): void;
  /** Vật đã thả đúng (đang chờ hiệu ứng xong để vào ô): không cho cầm lại. */
  isDone(): boolean;
  placed?: Point;
  forwardRef: React.RefObject<ViewHandle | null>;
  qaId?: string;
}) {
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [dragging, setDragging] = useState(false);
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;
  const onStartRef = useRef(onStart);
  onStartRef.current = onStart;
  const isDoneRef = useRef(isDone);
  isDoneRef.current = isDone;
  // Vật vào ô thì view kéo bị gỡ, `release` có thể không bao giờ tới: trả khoá để các vật còn lại vẫn kéo được.
  useEffect(() => {
    if (placed && dragLock.current === item.id) dragLock.current = null;
  }, [placed, dragLock, item.id]);
  const geo = useRef({ home, zones, radius });
  geo.current = { home, zones, radius };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => {
          if (dragLock.current || isDoneRef.current()) return false;
          dragLock.current = item.id;
          return true;
        },
        onPanResponderGrant: () => {
          setDragging(true);
          onStartRef.current?.();
        },
        // Hệ thống giành quyền chạm (cuộc gọi, cử chỉ): thả vật về chỗ cũ, không kẹt giữa màn hình.
        onPanResponderTerminate: () => {
          dragLock.current = null;
          setDragging(false);
          Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => pan.setValue({ x: toStage(g.dx), y: toStage(g.dy) }),
        onPanResponderRelease: async (_, g) => {
          const { home: h, zones: zs, radius: r } = geo.current;
          dragLock.current = null;
          setDragging(false);
          const drop = { x: h.x + toStage(g.dx), y: h.y + toStage(g.dy) };
          const z = snapTarget(drop, zs, r);
          const ok = z >= 0 && (await onDropRef.current(z));
          const to = ok ? { x: zs[z].x - h.x, y: zs[z].y - h.y } : { x: 0, y: 0 }; // sai: trượt về
          Animated.spring(pan, { toValue: to, useNativeDriver: false }).start();
        },
      }),
    [pan, dragLock, item.id],
  );

  if (placed) return null;
  return (
    <Animated.View
      ref={forwardRef}
      collapsable={false}
      testID={`drag-${item.id}`}
      {...responder.panHandlers}
      style={[
        styles.abs,
        {
          left: home.x - size / 2,
          top: home.y - size / 2,
          zIndex: dragging ? 20 : 2,
          transform: [...pan.getTranslateTransform(), { scale: dragging ? 1.07 : 1 }],
        },
      ]}
    >
      <ItemSprite item={item} size={size} />
      <QaTarget id={qaId} />
    </Animated.View>
  );
}

export function DragMatch({ lesson, params, api }: GameProps<DragMatchParams>) {
  const items = useMemo(() => playableItems(lesson.items), [lesson.items]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [placed, setPlaced] = useState<Set<string>>(new Set());
  const dragLock = useRef<string | null>(null);
  const done = useRef<Set<string>>(new Set());
  const alive = useRef(true);
  const lastSay = useRef<Promise<void>>(Promise.resolve());
  const speakingId = useSpeakingItem();
  const refs = useRef<Record<string, React.RefObject<ViewHandle | null>>>({});
  const refFor = (id: string) => (refs.current[id] ??= React.createRef<ViewHandle>());

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      dragLock.current = null;
    };
  }, []);

  // Hai hàng (vật ở trên, vùng thả ở dưới) phải vừa chiều cao thấp (~316dp trên Galaxy A22).
  // Hàng trên bắt đầu sau dải nút nên bề rộng ô hẹp hơn: co cỡ vật (tối đa 120) để còn ≥ 24dp giữa hai vật.
  // Hàng vật bắt đầu DRAG_TOP dưới đỉnh nội dung để vòng gợi ý (nở 12dp) không đè dải sao.
  const slotW = items.length > 0 ? (size.width - HOME_BUTTON_RESERVE) / items.length : Infinity;
  const sz = Math.max(
    theme.touch.min,
    Math.min(fitDragSize(size.height - DRAG_TOP - LABEL_STRIP), DRAG_MAX, Math.floor(slotW - theme.touch.gap)),
  );
  const homes = layoutRow(items.length, size.width, DRAG_TOP + sz / 2, HOME_BUTTON_RESERVE);
  const zones = layoutRow(items.length, size.width, zoneCenterY(size.height, sz));
  const remaining = items.filter((i) => !placed.has(i.id));

  useEffect(() => {
    if (size.width === 0) return;
    if (items.length === 0 || remaining.length === 0) {
      let active = true;
      (async () => {
        await lastSay.current;
        if (!active || !alive.current) return;
        api.turnFinished();
        api.complete();
      })();
      return () => {
        active = false;
      };
    }
    api.setHintTarget(refFor(remaining[0].id), undefined, undefined, { itemId: remaining[0].id });
    // eslint-disable-next-line
  }, [placed, size.width]);

  const drop = (item: LearningItem) => async (zone: number) => {
    api.reportInteraction();
    const ok = items[zone]?.id === item.id; // mỗi vật có đúng một vùng (theo thứ tự)
    if (ok) done.current.add(item.id); // ghi ngay lúc nhả tay, trước khi chờ hiệu ứng
    await api.reportAnswer(ok, ok ? item : items[zone]);
    if (!alive.current) return ok;
    if (ok) {
      lastSay.current = api.sayItem(item);
      setPlaced((p) => new Set(p).add(item.id));
    }
    return ok;
  };

  return (
    <View style={styles.root} onLayout={(e) => setSize(e.nativeEvent.layout)} testID="drag-match">
      {size.width > 0 &&
        items.map((item, i) => {
          const isPlaced = placed.has(item.id);
          return (
            <View
              key={`zone-${item.id}`}
              style={[
                styles.abs,
                styles.zone,
                { width: sz, height: sz, left: zones[i].x - sz / 2, top: zones[i].y - sz / 2 },
                params.target === 'basket' && styles.basket,
                isPlaced && styles.zonePlaced,
              ]}
            >
              <View style={{ opacity: isPlaced ? 1 : params.target === 'shadow' ? 0.15 : 0.35 }}>
                <ItemSprite item={item} size={sz - 20} bare={!isPlaced} />
              </View>
              {isPlaced && (
                <View style={[styles.zoneLabel, { top: sz - 4, width: sz, height: LABEL_STRIP }]} pointerEvents="none">
                  <ContentLabel item={item} fitWidth={sz} highlight={speakingId === item.id} style={styles.labelText} />
                </View>
              )}
              {/* QA: vùng thả đúng của vật đang được kéo (target-zone-correct) và các vùng sai (target-zone-wrong-N) */}
              <QaTarget id={QA && remaining[0] ? (item.id === remaining[0].id ? 'target-zone-correct' : `target-zone-wrong-${i + 1}`) : undefined} />
            </View>
          );
        })}
      {size.width > 0 &&
        items.map((item, i) => (
          <Draggable
            key={item.id}
            size={sz}
            dragLock={dragLock}
            isDone={() => done.current.has(item.id)}
            item={item}
            home={homes[(i + 1) % items.length]}
            zones={zones}
            radius={params.snapRadiusDp}
            placed={placed.has(item.id) ? zones[i] : undefined}
            onStart={() => {
              api.reportInteraction();
              void api.sayItem(item);
            }}
            onDrop={drop(item)}
            forwardRef={refFor(item.id)}
            qaId={QA && item.id === remaining[0]?.id ? 'target-correct' : undefined}
          />
        ))}
    </View>
  );
}

export const dragMatchGame: GameDefinition<DragMatchParams> = defineLegacyGame({
  type: 'drag-match',
  paramsSchema,
  slots: ['G3'],
  estimatedSeconds: 75,
  itemRules: { min: 3, max: 4, kinds: ['word'] },
  Component: DragMatch,
});
registerGame(dragMatchGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  abs: { position: 'absolute' },
  // Nhãn nằm trong dải riêng NGAY DƯỚI ô (top = sz, trong hệ toạ độ ô trừ viền), không phủ lên hình.
  zoneLabel: { position: 'absolute', left: -4, justifyContent: 'center', alignItems: 'center' },
  labelText: { fontSize: LABEL_FONT, lineHeight: LABEL_FONT + 4 },
  zone: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius, borderWidth: 4, borderStyle: 'dashed', borderColor: theme.colors.primary },
  zonePlaced: { borderStyle: 'solid', borderColor: theme.colors.accent, backgroundColor: 'rgba(46,196,182,0.12)' },
  basket: { backgroundColor: 'rgba(255,159,28,0.25)' },
});
