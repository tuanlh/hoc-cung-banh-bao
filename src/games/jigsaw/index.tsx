import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { assets } from '../../core/content';
import type { LearningItem } from '../../core/content/schema';
import type { ViewHandle } from '../../core/guidance';
import { hasMasteryData, prioritizeItemsForReview, useProgress } from '../../core/progress';
import { QA, QaTarget } from '../../core/qa';
import { ContentLabel, NAV_RESERVE, theme, toStage, useScreenMetrics } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { clampStartRound } from '../engine/types';

export const paramsSchema = z.object({
  pieces: z.union([z.literal(2), z.literal(3)]).default(2),
  rounds: z.number().int().min(1).max(3).default(2),
  snapRadiusDp: z.number().min(80).default(100),
});
export type JigsawParams = z.infer<typeof paramsSchema>;

/** Sai bao nhiêu lần thì hiện khung chỗ đúng và nới vùng hút (bé vẫn tự kéo; KHÔNG tự ghép hộ). */
export const EASE_AFTER_WRONG = 2;
/** Hệ số nới bán kính hút sau `EASE_AFTER_WRONG` lần thả sai. */
export const EASE_SNAP_FACTOR = 1.6;
export const MIN_PIECE_DP = 140;
/** Khoảng cách khung đích - khay: vòng gợi ý (pad 12) quanh mảnh trong khay vẫn cách khung nét đứt >= 24dp. */
export const JIGSAW_GAP = 24 + 12;
/** Bo góc mảnh (chỉ thẩm mỹ, không đổi hitbox/kích thước). */
export const PIECE_RADIUS = 16;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Vùng của từng mảnh trong ảnh (đơn vị 0–1): 2 mảnh = trái/phải; 3 mảnh = trái + phải-trên + phải-dưới. */
export function pieceRects(pieces: 2 | 3): Rect[] {
  return pieces === 2
    ? [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }]
    : [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }];
}

/** Khoảng cách giữa hai điểm. */
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Cạnh ảnh: vừa 2 cột (khung + khay) và chiều cao; mảnh nhỏ nhất ≥ 140dp khi có thể. */
export function boardSize(contentWidth: number, contentHeight: number, reserveLeft = 0): number {
  return Math.max(
    MIN_PIECE_DP * 2,
    Math.min(300, contentHeight - 8, Math.floor((contentWidth - reserveLeft - JIGSAW_GAP) / 2)),
  );
}

interface PieceProps {
  rect: Rect;
  S: number;
  src: number | undefined;
  home: { x: number; y: number }; // góc trên-trái của mảnh trong khay
  slot: { x: number; y: number }; // góc trên-trái của chỗ đúng
  radius: number;
  placed: boolean;
  forwardRef: React.RefObject<ViewHandle | null>;
  testID: string;
  onDrop(ok: boolean): void;
  onTouch(): void;
  qaId?: string;
}

function Piece({ rect, S, src, home, slot, radius, placed, forwardRef, testID, onDrop, onTouch, qaId }: PieceProps) {
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const geo = useRef({ home, slot, radius, rect, S });
  geo.current = { home, slot, radius, rect, S };
  const cbs = useRef({ onDrop, onTouch });
  cbs.current = { onDrop, onTouch };

  // Bé thả trúng: mảnh trượt khớp vào chỗ đúng. Sân đổi cỡ giữa chừng: đặt lại ngay theo hình học mới.
  const wasPlaced = useRef(placed);
  useEffect(() => {
    const to = placed ? { x: slot.x - home.x, y: slot.y - home.y } : { x: 0, y: 0 }; // chưa đặt: luôn ở khay (tránh lệch vị trí cũ)
    const justPlaced = placed && !wasPlaced.current;
    wasPlaced.current = placed;
    if (justPlaced) Animated.spring(pan, { toValue: to, useNativeDriver: false }).start();
    else {
      pan.stopAnimation();
      pan.setValue(to);
    }
  }, [placed, slot.x, slot.y, home.x, home.y, pan]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !placedRef.current,
        onPanResponderGrant: () => cbs.current.onTouch(),
        onPanResponderMove: (_, g) => pan.setValue({ x: toStage(g.dx), y: toStage(g.dy) }),
        onPanResponderTerminate: () => Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start(),
        onPanResponderRelease: (_, g) => {
          const { home: h, slot: s, radius: r, rect: rc, S: size } = geo.current;
          const center = { x: h.x + toStage(g.dx) + (rc.w * size) / 2, y: h.y + toStage(g.dy) + (rc.h * size) / 2 };
          const target = { x: s.x + (rc.w * size) / 2, y: s.y + (rc.h * size) / 2 };
          const ok = dist(center, target) <= r;
          if (!ok) Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start(); // sai: trượt về khay
          cbs.current.onDrop(ok);
        },
      }),
    [pan],
  );
  const placedRef = useRef(placed);
  placedRef.current = placed;

  const pw = rect.w * S;
  const ph = rect.h * S;
  return (
    <Animated.View
      ref={forwardRef}
      collapsable={false}
      testID={testID}
      {...responder.panHandlers}
      style={[styles.piece, { left: home.x, top: home.y, width: pw, height: ph, zIndex: placed ? 0 : 5 }, placed ? styles.piecePlaced : null, { transform: pan.getTranslateTransform() }]}
    >
      {src !== undefined && (
        <Image source={src} style={{ position: 'absolute', left: -rect.x * S, top: -rect.y * S, width: S, height: S }} resizeMode="contain" />
      )}
      <QaTarget id={qaId} />
    </Animated.View>
  );
}

/**
 * Ghép hình: kéo 2–3 mảnh cắt từ ảnh mục vào khung mờ 25%. Chống kẹt: sau 2 lần thả sai thì viền sáng chỗ đúng và nới
 * vùng hút; app không bao giờ tự ghép mảnh. Ghép xong → ảnh sáng + đọc từ + nhãn.
 */
export function Jigsaw({ step, params, api, startRound }: GameProps<JigsawParams>) {
  const initialMastery = useMemo(() => useProgress.getState?.().itemMastery ?? {}, []);
  const items = useMemo(
    () => (hasMasteryData(initialMastery) ? prioritizeItemsForReview(step.items, initialMastery) : step.items),
    [step.items, initialMastery],
  );
  const maxRounds = Math.max(1, Math.min(params.rounds, items.length));
  const [round, setRound] = useState(() => clampStartRound(startRound, maxRounds));
  const item: LearningItem = items[round % items.length];
  const rects = useMemo(() => pieceRects(params.pieces), [params.pieces]);
  const [placed, setPlaced] = useState<boolean[]>(() => rects.map(() => false));
  // Bản đồng bộ của `placed` để đọc ngoài render (timer/handler) mà không cần side effect trong updater.
  const placedRef = useRef(placed);
  const commitPlaced = (next: boolean[]) => {
    placedRef.current = next;
    setPlaced(next);
  };
  const [done, setDone] = useState(false);
  const wrong = useRef(0);
  const alive = useRef(true);
  const [eased, setEased] = useState(false);
  const speakingId = useSpeakingItem();
  const metrics = useScreenMetrics();
  const S = boardSize(metrics.contentWidth, metrics.contentHeight, NAV_RESERVE);
  const refs = useRef<ViewHandleRefs>({});
  const refFor = (i: number) => (refs.current[i] ??= React.createRef<ViewHandle>());
  const src = assets.image(item.image ?? item.scene);

  // Khung đích ở trái, khay mảnh ở phải; vị trí trong container (S*2+gap) × S.
  const boardX = 0;
  const trayX = S + JIGSAW_GAP;
  const slots = rects.map((r) => ({ x: boardX + r.x * S, y: r.y * S }));
  const homes = useMemo(() => {
    const h = rects.map((r, i) => {
      if (params.pieces === 2) return { x: trayX + i * (S / 2), y: 0 };
      return i === 0 ? { x: trayX, y: 0 } : { x: trayX + S / 2, y: (i - 1) * (S / 2) };
    });
    // Đảo vị trí khay (mảnh đầu sang chỗ khác) để không trùng đúng hình chữ L ban đầu của khung.
    if (params.pieces === 2) return [h[1], h[0]];
    return h;
  }, [rects, params.pieces, S, trayX]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const finishing = useRef(false);
  const finishRound = async () => {
    if (finishing.current) return;
    finishing.current = true;
    setDone(true);
    const sayP = api.sayItem(item);
    await api.reportAnswer(true, item);
    await sayP;
    if (!alive.current) return;
    api.turnFinished();
    if (round + 1 >= maxRounds || api.shouldWrapUp) api.complete();
    else {
      // Reset placed/done cùng lúc đổi round (React gộp một lần render) để mảnh mới không thấy placed=true của round cũ.
      commitPlaced(rects.map(() => false));
      setDone(false);
      setRound(round + 1);
    }
  };

  const place = (i: number) => {
    const prev = placedRef.current;
    if (prev[i]) return;
    const next = prev.map((p, k) => (k === i ? true : p));
    commitPlaced(next);
    if (next.every(Boolean)) void finishRound();
  };

  const firstFree = (p: boolean[]) => p.findIndex((x) => !x);

  useEffect(() => {
    finishing.current = false;
    wrong.current = 0;
    setEased(false);
  }, [round]);

  const hintIdx = Math.max(0, firstFree(placed));
  useEffect(() => {
    if (!done) api.setHintTarget(refFor(hintIdx), undefined, undefined, { itemId: item.id });
    // eslint-disable-next-line
  }, [round, placed]);

  useEffect(() => {
    void api.sayPromptWithItem('vi/prompt-jigsaw', item);
    // eslint-disable-next-line
  }, [round]);

  const onDrop = (i: number) => async (ok: boolean) => {
    api.reportInteraction();
    if (ok) {
      place(i);
      return;
    }
    wrong.current += 1;
    if (wrong.current >= EASE_AFTER_WRONG) setEased(true);
    await api.reportAnswer(false);
  };

  return (
    <View style={[styles.outer, { paddingLeft: NAV_RESERVE }]}>
    <View style={[styles.root, { width: S * 2 + JIGSAW_GAP, height: S }]} testID="jigsaw">
      <View style={[styles.frame, { left: boardX, width: S, height: S }]} pointerEvents="none">
        {src !== undefined && (
          <Image source={src} style={{ width: S, height: S, opacity: done ? 1 : 0.25 }} resizeMode="contain" testID={done ? 'jigsaw-full' : 'jigsaw-ghost'} />
        )}
      </View>
      {eased && !done && placed[hintIdx] === false && (
        <View
          testID="jigsaw-slot-hint"
          pointerEvents="none"
          style={[styles.slotHint, { left: slots[hintIdx].x, top: slots[hintIdx].y, width: rects[hintIdx].w * S, height: rects[hintIdx].h * S }]}
        />
      )}
      {/* QA: chỗ đúng của mảnh đang gợi ý, để bộ chạy tự động kéo thả tới. */}
      {QA && !done && placed[hintIdx] === false && (
        <View pointerEvents="none" style={{ position: 'absolute', left: slots[hintIdx].x, top: slots[hintIdx].y, width: rects[hintIdx].w * S, height: rects[hintIdx].h * S }}>
          <QaTarget id="target-zone-correct" />
        </View>
      )}
      {rects.map((r, i) => (
        <Piece
          key={`${round}-${i}`}
          testID={`piece-${i}`}
          rect={r}
          S={S}
          src={src}
          home={homes[i]}
          slot={slots[i]}
          radius={eased ? params.snapRadiusDp * EASE_SNAP_FACTOR : params.snapRadiusDp}
          placed={placed[i]}
          forwardRef={refFor(i)}
          onDrop={onDrop(i)}
          onTouch={api.reportInteraction}
          qaId={QA && i === hintIdx ? 'target-correct' : undefined}
        />
      ))}
      {done && (
        <View style={styles.label} pointerEvents="none">
          <ContentLabel item={item} highlight={speakingId === item.id} />
        </View>
      )}
    </View>
    </View>
  );
}

type ViewHandleRefs = Record<number, React.RefObject<ViewHandle | null>>;

export const jigsawGame: GameDefinition<JigsawParams> = defineLegacyGame({
  type: 'jigsaw',
  paramsSchema,
  slots: ['G3'],
  estimatedSeconds: 80,
  itemRules: { min: 1, max: 6, kinds: ['word', 'letter', 'phrase'] },
  Component: Jigsaw,
});
registerGame(jigsawGame);

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  root: { alignSelf: 'center' },
  frame: {
    position: 'absolute', top: 0, borderWidth: 4, borderStyle: 'dashed', borderColor: theme.colors.primary,
    borderRadius: theme.radius, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  piece: {
    position: 'absolute', overflow: 'hidden', borderWidth: 2, borderColor: '#FFE0B2', backgroundColor: theme.colors.white, borderRadius: PIECE_RADIUS,
    elevation: 3, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  /** Mảnh đã vào chỗ: vuông góc, liền mạch với ảnh. */
  piecePlaced: { borderRadius: 0, borderColor: theme.colors.white, elevation: 0, shadowOpacity: 0 },
  slotHint: { position: 'absolute', borderWidth: 8, borderColor: '#FFB703', borderRadius: PIECE_RADIUS, backgroundColor: 'rgba(255,183,3,0.18)' },
  label: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
});
