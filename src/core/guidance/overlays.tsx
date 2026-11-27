import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { toStageRect, useViewport } from '../ui-kit/viewport';

export type ViewHandle = React.ComponentRef<typeof View>;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MEASURE_POLL_MS = 120;
const same = (a: Rect | undefined, b: Rect) =>
  !!a && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;

/**
 * Đo toạ độ (theo cửa sổ) của view đích khi `visible` bật. Đo lại định kỳ vì đích có thể đang di chuyển
 * (kéo thả, lò xo trượt về, bóng nảy) hoặc chưa layout xong lúc đo lần đầu.
 */
export function useTargetRect(ref: React.RefObject<ViewHandle | null> | null | undefined, visible: boolean): Rect | undefined {
  const [rect, setRect] = useState<Rect | undefined>();
  useEffect(() => {
    if (!visible || !ref?.current) {
      setRect(undefined);
      return;
    }
    let alive = true;
    const measure = () => {
      ref.current?.measureInWindow((wx, wy, ww, wh) => {
        const next = toStageRect({ x: wx, y: wy, width: ww, height: wh });
        if (alive) setRect((prev) => (same(prev, next) ? prev : next));
      });
    };
    // Chuỗi setTimeout thay cho setInterval: đồng hồ giả của jest bị quay vô hạn khi một interval bị huỷ giữa lượt tua.
    let timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      measure();
      timer = setTimeout(loop, MEASURE_POLL_MS);
    };
    loop();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [ref, visible]);
  return rect;
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
const EDGE = 4;
/** Đỉnh vòng/mũi tên/bàn tay không lên cao hơn mức này (tránh dải sao HUD). */
export const HINT_TOP = 24;
/** Lề dưới tối thiểu của vòng/mũi tên/bàn tay. */
export const HINT_BOTTOM = 16;
const SAFE_TOP = HINT_TOP;
const NAV_ZONE = { right: 170, bottom: 90 };

/** Vị trí vòng sáng (đã kẹp trong màn: đỉnh >= HINT_TOP, đáy <= H-HINT_BOTTOM; đích quá cao thì thu vòng). */
export function highlightFrame(rect: Rect, pad: number, screen: { width: number; height: number }) {
  const width = rect.width + pad * 2;
  const top = Math.max(rect.y - pad, HINT_TOP);
  const bottom = Math.max(top, Math.min(rect.y + rect.height + pad, screen.height - HINT_BOTTOM));
  return {
    width,
    height: bottom - top,
    left: clamp(rect.x - pad, EDGE, screen.width - width - EDGE),
    top,
  };
}

/** Tuỳ chọn gợi ý riêng của từng game (không bắt buộc; mặc định hành vi chung). */
export interface HintOptions {
  /** Vùng mũi tên không được che (vd các chấm xám), toạ độ cửa sổ, tính từ rect đích đã đo. */
  avoid?: (rect: Rect) => Rect[];
}

const HEAD_W = 72; // thân mũi tên (tam giác) rộng 72, cao ARROW_H
const RING_PAD = 12; // đệm vòng sáng quanh đích (Highlight)
const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/**
 * Mũi tên: thử lần lượt phía trên, phía dưới, bên phải, bên trái vòng sáng (xoay chỉ vào đích). Chọn vị trí đầu tiên nằm
 * trong [HINT_TOP, H-HINT_BOTTOM], không đè vòng, nút nav, hay `avoid`; không có thì chọn vị trí đè ít nhất.
 * `left/top` là góc trái-trên của view mũi tên (rộng `size`, cao ARROW_H) trước khi xoay quanh tâm; `box` là hộp nhìn thấy.
 */
export function arrowPlacement(rect: Rect, size: number, screen: { width: number; height: number }, avoid: Rect[] = []) {
  const ring = highlightFrame(rect, RING_PAD, screen);
  const ringBox: Rect = { x: ring.left, y: ring.top, width: ring.width, height: ring.height };
  const cy = ring.top + ring.height / 2;
  type Cand = { left: number; top: number; rotate: number; box: Rect };
  const vertical = (rotate: number, top: number, dx = 0): Cand => {
    const left = clamp(rect.x + dx + rect.width / 2 - size / 2, EDGE, screen.width - size - EDGE);
    top = clamp(top, SAFE_TOP, screen.height - ARROW_H - HINT_BOTTOM);
    return { left, top, rotate, box: { x: left + (size - HEAD_W) / 2, y: top, width: HEAD_W, height: ARROW_H } };
  };
  const side = (rotate: number, bx: number, dy = 0): Cand => {
    bx = clamp(bx, EDGE, screen.width - ARROW_H - EDGE);
    const by = clamp(cy + dy - HEAD_W / 2, SAFE_TOP, screen.height - HINT_BOTTOM - HEAD_W);
    // Xoay 90° quanh tâm view (size × ARROW_H): hộp nhìn thấy rộng ARROW_H, cao HEAD_W.
    return { left: bx + ARROW_H / 2 - size / 2, top: by + HEAD_W / 2 - ARROW_H / 2, rotate, box: { x: bx, y: by, width: ARROW_H, height: HEAD_W } };
  };
  const cands: Cand[] = [
    vertical(0, ring.top - ARROW_H - 2),
    vertical(180, ring.top + ring.height + 2),
    side(90, ring.left + ring.width + 2), // bên phải vòng, mũi tên chỉ sang trái
    side(-90, ring.left - ARROW_H - 2), // bên trái vòng, mũi tên chỉ sang phải
  ];
  // Dự phòng khi xung quanh dày đặc vật cản: trượt mũi tên dọc theo cạnh vòng (vẫn sát vòng, vẫn chỉ vào đích).
  for (const off of [-48, 48, -96, 96, -144, 144, -192, 192]) {
    cands.push(vertical(0, ring.top - ARROW_H - 2, off), vertical(180, ring.top + ring.height + 2, off));
    cands.push(side(90, ring.left + ring.width + 2, off), side(-90, ring.left - ARROW_H - 2, off));
  }
  const score = (c: Cand) => {
    let s = overlap(c.box, ringBox) * 100;
    for (const o of avoid) s += overlap(c.box, o) * 10;
    // Cụm nút home/back ở góc trên trái: không đặt mũi tên đè lên.
    if (c.left < NAV_ZONE.right && c.box.y < NAV_ZONE.bottom) s += 1e6;
    return s;
  };
  let best = cands[0];
  let bestScore = score(best);
  for (const c of cands) {
    const sc = score(c);
    if (sc < bestScore) {
      best = c;
      bestScore = sc;
    }
    if (bestScore === 0) break;
  }
  return { left: best.left, top: best.top, flip: best.rotate === 180, rotate: best.rotate, box: best.box };
}

/** Nhấp nháy ~1.5Hz (chu kỳ 667ms, an toàn < 3Hz). */
export const BLINK_HZ = 1.5;
function useBlink(active: boolean) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active) return;
    const half = 1000 / BLINK_HZ / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.45, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, v]);
  return v;
}

const ARROW = 96;
const ARROW_H = 48;

/** Mũi tên vàng/cam viền trắng, chỉ vào tâm vùng đích (từ phía trên). */
export function PointerArrow({ rect, visible, avoid }: { rect?: Rect; visible: boolean; avoid?: (rect: Rect) => Rect[] }) {
  const blink = useBlink(visible && !!rect);
  const screen = useViewport();
  if (!visible || !rect) return null;
  const p = arrowPlacement(rect, ARROW, screen, avoid?.(rect));
  return (
    <Animated.View
      pointerEvents="none"
      testID="pointer-arrow"
      style={[styles.abs, { left: p.left, top: p.top, width: ARROW, opacity: blink, transform: p.rotate ? [{ rotate: `${p.rotate}deg` }] : [] }]}
    >
      <View style={styles.arrowHead} />
      <View style={styles.arrowStem} />
    </Animated.View>
  );
}

/** Vòng sáng quanh vùng đích. */
export function Highlight({ rect, visible, strong }: { rect?: Rect; visible: boolean; strong?: boolean }) {
  const blink = useBlink(visible && !!rect);
  const screen = useViewport();
  if (!visible || !rect) return null;
  const pad = 12;
  const f = highlightFrame(rect, pad, screen);
  return (
    <Animated.View
      pointerEvents="none"
      testID="highlight"
      style={[
        styles.abs,
        styles.ring,
        {
          left: f.left,
          top: f.top,
          width: f.width,
          height: f.height,
          borderWidth: strong ? 10 : 6,
          opacity: blink,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  arrowHead: {
    width: 0,
    height: 0,
    alignSelf: 'center',
    borderLeftWidth: 36,
    borderRightWidth: 36,
    borderTopWidth: 48,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FFB703',
  },
  arrowStem: { width: 28, height: 0, alignSelf: 'center' },
  ring: { borderColor: '#FFB703', borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.2)' },
});

/** Mũi tên nhỏ chỉ xuống, nhấp nháy ~1.5Hz, đặt ngay trong layout (dùng ở sảnh/bản đồ bài). */
export function InlineArrow({ visible = true }: { visible?: boolean }) {
  const blink = useBlink(visible);
  if (!visible) return null;
  return (
    <Animated.View testID="suggest-arrow" pointerEvents="none" style={{ opacity: blink, alignSelf: 'center' }}>
      <View style={styles.arrowHead} />
    </Animated.View>
  );
}
