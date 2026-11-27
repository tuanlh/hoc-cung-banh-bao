import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { assets, content } from '../../core/content';
import type { LearningItem } from '../../core/content/schema';
import { QA, QaTarget } from '../../core/qa';
import { BigTouchable, ContentLabel, theme, toStage, toStagePoint } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite } from '../engine/ItemSprite';
import { Burst, Lines, polylinePath, useAlive, useRefMap, useSpringTo, useStage, wait, Wiggle, Zone, type Point, type SceneLine } from '../engine/scene';
import { Animated } from 'react-native';

export const paramsSchema = z.object({ minDots: z.number().int().min(3).max(8).default(5) });
export type ConnectParams = z.infer<typeof paramsSchema>;

export const PROMPT_REF = 'vi/prompt-connect-dots';
export const MAX_DOTS = 8;
export const REVEAL_PAUSE_MS = 1600;
/** Vùng chạm mỗi chấm (≥ 96dp theo ui-kit). */
export const DOT = 96;
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/**
 * Dãy cần nối. Số: 1 → số lớn nhất của bài (ít nhất `minDots`, nhiều nhất 8).
 * Chữ: các chữ liên tiếp tính từ chữ đầu của bài, đủ `minDots` chấm (lùi lại nếu chạm Z).
 */
export function dotSequence(items: LearningItem[], minDots: number, lookup: (id: string) => LearningItem = (id) => content.item(id)): LearningItem[] {
  if (!items.length) return [];
  if (items.every((i) => i.kind === 'number')) {
    const max = Math.min(MAX_DOTS, Math.max(minDots, ...items.map((i) => i.value ?? 1)));
    return Array.from({ length: max }, (_, k) => items.find((i) => i.value === k + 1) ?? lookup(`number-${k + 1}`));
  }
  const at = items.map((i) => LETTERS.indexOf((i.letter ?? i.en).toLowerCase())).filter((n) => n >= 0).sort((a, b) => a - b);
  if (!at.length) return [];
  const len = Math.min(MAX_DOTS, Math.max(minDots, items.length));
  const first = Math.min(at[0], LETTERS.length - len);
  return Array.from({ length: len }, (_, k) => {
    const l = LETTERS[first + k];
    return items.find((i) => (i.letter ?? i.en).toLowerCase() === l) ?? lookup(`letter-${l}`);
  });
}

/** Khe tối thiểu giữa hai vùng chạm (hiến pháp I). */
export const DOT_GAP = 24;
/** Độ thụt tối đa của hai cột ngoài cùng, để các chấm tạo thành hình tròn trịa. */
const BULGE = 40;

/**
 * Chấm xếp thành vòng khép kín hai hàng: hàng trên đi trái → phải, hàng dưới đi phải → trái. Cột cách nhau
 * ≥ DOT + DOT_GAP và hai hàng cũng vậy, nên 8 chấm vẫn không đè nhau trên màn 760×300dp.
 */
export function dotRing(n: number, width: number, height: number): Point[] {
  const cols = Math.ceil(n / 2);
  const left = width * 0.24; // chừa góc nút nhà / Back
  const right = width - DOT / 2 - 8;
  const step = cols > 1 ? (right - left) / (cols - 1) : 0;
  const top = DOT / 2 + 4;
  const bottom = Math.max(top + DOT + DOT_GAP, height - DOT / 2 - 4);
  const bulge = Math.max(0, Math.min(BULGE, (bottom - top - DOT - DOT_GAP) / 2));
  const edge = (x: number) => (cols > 2 && (Math.abs(x - left) < 1 || Math.abs(x - right) < 1) ? bulge : 0);
  const upper = Array.from({ length: cols }, (_, c) => {
    const x = left + c * step;
    return { x, y: top + edge(x) };
  });
  const rest = n - cols;
  // Hàng dưới ít hơn một chấm thì đặt so le giữa các cột trên.
  const lower = Array.from({ length: rest }, (_, i) => {
    const x = right - i * step - ((cols - rest) * step) / 2;
    return { x, y: bottom - edge(x) };
  });
  return [...upper, ...lower];
}

/** Nối điểm: chạm (hoặc kéo ngón qua) các chấm theo thứ tự; mỗi chấm được đọc to; nối xong hiện hình. */
export function ConnectDots({ lesson, params, api }: GameProps<ConnectParams>) {
  const seq = useMemo(() => dotSequence(lesson.items, params.minDots), [lesson.items, params.minDots]);
  const [done, setDone] = useState(0);
  const [miss, setMiss] = useState<{ i: number; n: number }>({ i: -1, n: 0 });
  const count = useRef(0);
  const alive = useAlive();
  const refFor = useRefMap();
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const board = useRef<React.ElementRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const spots = dotRing(seq.length, stage.width, stage.height);
  const finished = seq.length > 0 && done >= seq.length;
  const reveal = lesson.items.find((i) => assets.image(i.image) !== undefined);
  const k = useSpringTo(finished, { friction: 5, tension: 40 });

  useEffect(() => {
    if (!seq.length) {
      api.complete();
      return;
    }
    void api.say(PROMPT_REF);
    // eslint-disable-next-line
  }, []);
  useEffect(() => {
    const next = seq[done];
    if (next) api.setHintTarget(refFor(next.id), undefined, undefined, { itemId: next.id });
    else api.setHintTarget(null);
    // eslint-disable-next-line
  }, [done, seq.length]);

  const connect = async (i: number) => {
    if (count.current >= seq.length) return;
    api.reportInteraction();
    if (i !== count.current) {
      if (i < count.current) {
        void api.sayItem(seq[i]);
        return;
      }
      setMiss((m) => ({ i, n: m.n + 1 }));
      await api.reportAnswer(false, seq[i]);
      return;
    }
    count.current += 1;
    setDone(count.current);
    api.say('sfx/pop', { channel: 'sfx' });
    const spoken = api.sayItem(seq[i]);
    if (count.current < seq.length) return;
    await spoken;
    if (!alive.current) return;
    await api.reportAnswer(true, seq[i]);
    if (!alive.current) return;
    if (reveal) await api.sayItem(reveal, { withPhrase: reveal.kind === 'letter' });
    await wait(REVEAL_PAUSE_MS);
    if (!alive.current) return;
    api.turnFinished();
    api.complete();
  };

  const live = useRef({ spots, connect });
  live.current = { spots, connect };
  /** Góc bàn chơi theo toạ độ cửa sổ thật (cùng hệ với pageX/pageY). */
  const measureOrigin = () => board.current?.measureInWindow?.((x, y) => (origin.current = { x, y }));
  const measureRef = useRef(measureOrigin);
  measureRef.current = measureOrigin;
  const drag = useMemo(
    () =>
      PanResponder.create({
        // Chỉ giành quyền chạm khi ngón thật sự kéo; chạm tại chỗ vẫn đến chấm bên dưới.
        onMoveShouldSetPanResponderCapture: (_, g) => Math.hypot(toStage(g.dx), toStage(g.dy)) > 14,
        // Đo lại lúc bắt đầu kéo: cửa sổ có thể đã đổi cỡ, hoặc màn còn đang trượt vào ở lần đo trước.
        onPanResponderGrant: () => measureRef.current(),
        onPanResponderMove: (e) => {
          const p = toStagePoint({ x: e.nativeEvent.pageX - origin.current.x, y: e.nativeEvent.pageY - origin.current.y });
          const i = count.current;
          const d = live.current.spots[i];
          if (d && Math.hypot(d.x - p.x, d.y - p.y) <= DOT * 0.55) void live.current.connect(i);
        },
      }),
    [],
  );

  const lines: SceneLine[] = [];
  if (done > 1) lines.push({ d: polylinePath(spots.slice(0, done), finished), color: theme.colors.primary, width: 10 });
  if (finished) lines.unshift({ d: polylinePath(spots, true), color: 'rgba(255,214,102,0.55)', width: 0, fill: true });
  const wrongAt = done + 1 < seq.length ? done + 1 : -1;
  const pic = Math.min(170, stage.height * 0.46);

  return (
    <View
      ref={board}
      collapsable={false}
      style={styles.root}
      testID="connect-dots"
      onLayout={(e) => {
        stage.onLayout(e);
        measureOrigin();
      }}
      {...drag.panHandlers}
    >
      {stage.ready && <Lines lines={lines} />}
      {stage.ready && finished && reveal && (
        <Animated.View pointerEvents="none" style={[styles.reveal, { left: stage.width * 0.6 - pic / 2, top: stage.height / 2 - pic / 2, transform: [{ scale: k }] }]} testID="dots-reveal">
          <ItemSprite item={reveal} size={pic} bare />
        </Animated.View>
      )}
      {stage.ready &&
        seq.map((item, i) => (
          <Zone key={item.id} ref={refFor(item.id)} at={spots[i]} width={DOT} height={DOT}>
            <Wiggle trigger={miss.i === i ? miss.n : 0}>
              <BigTouchable
                testID={`dot-${i}`}
                onPress={() => void connect(i)}
                style={styles.hit}
                overlay={<QaTarget id={QA && !finished ? (i === done ? 'target-correct' : i === wrongAt ? 'target-wrong-1' : undefined) : undefined} />}
              >
                <View style={[styles.dot, i < done && styles.dotDone]}>
                  <ContentLabel item={item} field={item.kind === 'letter' ? 'letter' : 'value'} bare highlight={speakingId === item.id} style={styles.glyph} />
                </View>
              </BigTouchable>
            </Wiggle>
          </Zone>
        ))}
      {stage.ready && finished && <Burst x={stage.width * 0.6} y={stage.height / 2} />}
    </View>
  );
}

export const connectDotsGame: GameDefinition<ConnectParams> = defineLegacyGame({
  type: 'connect-dots',
  paramsSchema,
  slots: ['G3'],
  estimatedSeconds: 60,
  itemRules: { min: 1, max: 10, kinds: ['number', 'letter'] },
  Component: ConnectDots,
});
registerGame(connectDotsGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  hit: { padding: 0, backgroundColor: 'transparent', width: DOT, height: DOT, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 94, height: 94, borderRadius: 47, backgroundColor: theme.colors.white, borderWidth: 5, borderColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', elevation: 4 },
  dotDone: { backgroundColor: '#E3FAF7', borderColor: theme.colors.accent },
  glyph: { fontSize: 40, lineHeight: 52, textAlign: 'center' },
  reveal: { position: 'absolute' },
});
