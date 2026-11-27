import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import glyphData from '../../../content/glyphs.json';
import type { LearningItem } from '../../core/content/schema';
import type { ViewHandle } from '../../core/guidance';
import { hasMasteryData, prioritizeItemsForReview, useProgress } from '../../core/progress';
import { QA, QaTarget } from '../../core/qa';
import { ContentLabel, theme, useScreenMetrics } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { clampStartRound } from '../engine/types';
import { advanceProgress, isStrokeComplete, pointAt, polylineLength, samplePolyline, startGesture, type Pt } from './geometry';

export const paramsSchema = z.object({
  rounds: z.number().int().min(1).max(3).default(2),
  /** Giữ để tương thích dữ liệu bài học; chế độ vuốt không còn chuyển sang chạm chấm. */
  fallbackAfterWrong: z.literal(2).default(2),
});
export type TraceLetterParams = z.infer<typeof paramsSchema>;

const GUIDE_STEP_DP = 12;
const GUIDE_DP = 8;
const TRAIL_DP = 20;

type Glyphs = { glyphs: Record<string, { strokes: number[][][] }> };
const GLYPHS = (glyphData as unknown as Glyphs).glyphs;

/** Khoá nét của mục: chữ cái viết hoa hoặc chữ số 1–9; không có → undefined. */
export function glyphKey(item: Pick<LearningItem, 'kind' | 'letter' | 'en' | 'value'>): string | undefined {
  const k = item.kind === 'letter' ? (item.letter ?? item.en).toUpperCase() : item.kind === 'number' ? String(item.value) : undefined;
  return k && GLYPHS[k] ? k : undefined;
}

/** Các nét của chữ (đơn vị 0–1, theo thứ tự viết); mỗi nét là polyline đi qua các điểm của glyph. */
export function glyphStrokes(key: string): Pt[][] {
  return (GLYPHS[key]?.strokes ?? []).map((st) => st.map(([x, y]) => ({ x, y })));
}

/** Vị trí (trong bảng) của view gợi ý 96dp quanh điểm `next` (0–1), kẹp cách mép 12dp. */
export function hintBoxPos(next: { x: number; y: number }, S: number, hit = 96) {
  return { left: Math.max(12, Math.min(S - hit - 12, next.x * S - hit / 2)), top: Math.max(12, Math.min(S - hit - 12, next.y * S - hit / 2)) };
}

/**
 * Tô chữ bằng VUỐT: bé đặt ngón tay ở đầu nét và kéo dọc theo nét. Tiến độ theo chiều dài nét (chiếu điểm chạm lên
 * polyline), chỉ tăng khi ngón tay trong dung sai rộng và đi đúng chiều; nhấc tay thì tiếp tục từ chỗ dừng (hoặc chạm
 * lại đầu nét để làm lại). Không có sai/thua, không âm thanh lỗi. Đủ ~90% chiều dài thì nét tự hút về đủ.
 */
export function TraceLetter({ step, params, api, startRound }: GameProps<TraceLetterParams>) {
  const initialMastery = useMemo(() => useProgress.getState?.().itemMastery ?? {}, []);
  const items = useMemo(() => {
    const valid = step.items.filter((i) => glyphKey(i));
    return hasMasteryData(initialMastery) ? prioritizeItemsForReview(valid, initialMastery) : valid;
  }, [step.items, initialMastery]);
  const maxRounds = Math.max(1, Math.min(params.rounds, items.length));
  const [round, setRound] = useState(() => clampStartRound(startRound, maxRounds));
  const item = items[round % Math.max(items.length, 1)];
  const unitStrokes = useMemo(() => (item ? glyphStrokes(glyphKey(item)!) : []), [item]);
  const [strokeIdx, setStrokeIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const strokeRef = useRef(0);
  const progressRef = useRef(0);
  const tracking = useRef(false);
  const finishing = useRef(false);
  const alive = useRef(true);
  const speakingId = useSpeakingItem();
  const metrics = useScreenMetrics();
  // Chừa ~30dp trên/dưới để vòng gợi ý (cao 120dp quanh điểm đầu nét) không chạm dải sao HUD.
  const S = Math.min(300, metrics.contentHeight - 60);
  const nextRef = useRef<ViewHandle>(null);
  const strokes = useMemo(() => unitStrokes.map((st) => st.map((p) => ({ x: p.x * S, y: p.y * S }))), [unitStrokes, S]);
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;
  const guides = useMemo(() => strokes.map((st) => samplePolyline(st, GUIDE_STEP_DP)), [strokes]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!item) return api.complete();
    setStrokeIdx(0);
    setProgress(0);
    strokeRef.current = 0;
    progressRef.current = 0;
    tracking.current = false;
    finishing.current = false;
    void api.sayItem(item);
    // eslint-disable-next-line
  }, [round]);

  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    const sayP = api.sayItem(item);
    await api.reportAnswer(true, item);
    await sayP;
    if (!alive.current) return;
    api.turnFinished();
    if (round + 1 >= maxRounds || api.shouldWrapUp) api.complete();
    else setRound(round + 1);
  };

  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Bảng tô đổi cỡ giữa chừng (xoay máy, chia đôi màn): quãng đã tô tính bằng dp nên co giãn theo bảng mới.
  const lastS = useRef(S);
  useEffect(() => {
    if (lastS.current === S) return;
    const ratio = S / lastS.current;
    lastS.current = S;
    tracking.current = false;
    progressRef.current *= ratio;
    setProgress(progressRef.current);
  }, [S]);

  const setProg = (v: number) => {
    progressRef.current = v;
    setProgress(v);
  };

  const update = (x: number, y: number) => {
    const st = strokesRef.current[strokeRef.current];
    if (!st || finishing.current) return;
    const np = advanceProgress(st, progressRef.current, { x, y });
    if (np <= progressRef.current) return;
    api.reportInteraction();
    if (isStrokeComplete(st, np)) {
      // Hút về đủ nét, sang nét kế (hoặc hoàn thành chữ).
      tracking.current = false;
      const last = strokeRef.current + 1 >= strokesRef.current.length;
      strokeRef.current += 1;
      setStrokeIdx(strokeRef.current);
      if (last) {
        setProg(polylineLength(st));
        void finishRef.current();
      } else {
        setProg(0);
      }
      return;
    }
    setProg(np);
  };

  const begin = (x: number, y: number) => {
    const st = strokesRef.current[strokeRef.current];
    if (!st || finishing.current) return;
    const start = startGesture(st, progressRef.current, { x, y });
    if (start === undefined) return;
    tracking.current = true;
    if (start !== progressRef.current) setProg(start);
    update(x, y);
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => begin(e.nativeEvent.locationX, e.nativeEvent.locationY),
        onPanResponderMove: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          // Ngón đặt ngoài vùng rồi trượt vào gần chỗ đang dừng/đầu nét thì bắt đầu tính.
          if (tracking.current) update(locationX, locationY);
          else begin(locationX, locationY);
        },
        onPanResponderRelease: () => {
          tracking.current = false;
        },
        onPanResponderTerminate: () => {
          tracking.current = false;
        },
      }),
    // eslint-disable-next-line
    [],
  );

  const bucket = Math.floor(progress / 30);
  useEffect(() => {
    if (item && strokeIdx < strokes.length) api.setHintTarget(nextRef, undefined, undefined, { itemId: item.id });
    // eslint-disable-next-line
  }, [round, strokeIdx, bucket]);

  if (!item || strokes.length === 0) return null;
  const done = strokeIdx >= strokes.length;
  const cur = strokes[Math.min(strokeIdx, strokes.length - 1)];
  const next = done ? cur[cur.length - 1] : pointAt(cur, progress);
  const HIT = 96;
  return (
    <View style={styles.root} testID="trace-letter">
      <View style={[styles.board, { width: S, height: S }]} testID="trace-board" {...responder.panHandlers}>
        {/* QA: đường còn lại của nét đang tô (dp trong bảng) cho bộ chạy tự động vuốt đúng đường. */}
        {QA && !done && <QaTarget id="qa-trace-board" data={{ path: qaTracePath(cur, progress) }} />}
        {guides.map((g, si) =>
          g.map(({ p, s }, i) => {
            const strokeCompleted = si < strokeIdx;
            const filled = strokeCompleted || (si === strokeIdx && s <= progress);
            const size = filled ? TRAIL_DP : GUIDE_DP;
            return (
              <View
                key={`${si}-${i}`}
                pointerEvents="none"
                style={[
                  styles.dot,
                  { left: p.x - size / 2, top: p.y - size / 2, width: size, height: size, borderRadius: size / 2 },
                  filled ? (strokeCompleted ? styles.dotStrokeDone : styles.dotDone) : null,
                ]}
              />
            );
          }),
        )}
        {!done && (
          <View
            ref={nextRef}
            collapsable={false}
            pointerEvents="none"
            style={{ position: 'absolute', ...hintBoxPos({ x: next.x / S, y: next.y / S }, S, HIT), width: HIT, height: HIT }}
          >
            <View pointerEvents="none" testID="dot-next" style={{ width: HIT, height: HIT }} />
            <QaTarget id="target-correct" />
          </View>
        )}
      </View>
      {/* Pill cao đúng bằng khung (S): lineHeight = S - viền 2×3dp, nên đỉnh/đáy thẻ khớp khung. */}
      <ContentLabel item={item} highlight={done || speakingId === item.id} style={{ lineHeight: S - 6, textAlignVertical: 'center', includeFontPadding: false }} />
    </View>
  );
}

/** QA: các điểm cách đều từ chỗ đang dừng tới cuối nét, làm tròn dp. */
export function qaTracePath(stroke: Pt[], progress: number): [number, number][] {
  const L = polylineLength(stroke);
  const from = Math.min(progress, L);
  const n = Math.max(1, Math.ceil((L - from) / 32));
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = pointAt(stroke, from + ((L - from) * i) / n);
    return [Math.round(p.x), Math.round(p.y)];
  });
}

export const traceLetterGame: GameDefinition<TraceLetterParams> = defineLegacyGame({
  type: 'trace-letter',
  paramsSchema,
  slots: ['G3'],
  estimatedSeconds: 80,
  itemRules: {
    min: 1,
    max: 3,
    kinds: ['letter', 'number'],
    validate: (items) => items.filter((i) => !glyphKey(i)).map((i) => `trace-letter: "${i.id}" không có nét (chỉ chữ cái, số 1–9)`),
  },
  Component: TraceLetter,
});
registerGame(traceLetterGame);

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.touch.gap },
  board: { backgroundColor: theme.colors.white, borderRadius: theme.radius, borderWidth: 4, borderColor: theme.colors.white },
  dot: { position: 'absolute', backgroundColor: '#BBBBBB' },
  dotDone: { backgroundColor: theme.colors.primary },
  dotStrokeDone: { backgroundColor: theme.colors.accent },
});
