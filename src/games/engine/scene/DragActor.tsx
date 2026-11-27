import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import type { ViewHandle } from '../../../core/guidance';
import { QaTarget } from '../../../core/qa';
import { toStage } from '../../../core/ui-kit';
import { dropIndex, TAP_SLOP, type Point } from './motion';

/** Đường đi do game điều khiển (vd quăng dây, kéo cá lên): vật trượt tới tâm (x, y) trong `ms`. */
export interface DragCommand {
  x: number;
  y: number;
  ms: number;
}

export interface DragActorProps {
  id: string;
  home: Point;
  width: number;
  height: number;
  /** Tâm các vùng thả. */
  zones: Point[];
  radius: number;
  /** Khoá dùng chung: mỗi lúc chỉ một vật được kéo (đa chạm). */
  lock: React.MutableRefObject<string | null>;
  /** Vật đã dùng xong: không cho cầm lại. */
  disabled?(): boolean;
  /** Ràng buộc đường đi của vật (vd xe bám đường): nhận tâm mong muốn, trả tâm được phép. */
  constrain?(center: Point): Point;
  onStart?(): void;
  /** Chạm mà không kéo. */
  onTap?(): void;
  /**
   * Thả trúng vùng `index`. Trả true để vật ở lại vùng đó, false để trượt về chỗ cũ, 'hold' để giữ nguyên chỗ thả
   * vì game sẽ điều khiển tiếp bằng `command`.
   */
  onDrop(index: number): Promise<boolean | 'hold'>;
  /** Mỗi đối tượng mới là một chặng đi; không bao giờ dùng để đưa vật tới đáp án khi bé chưa chọn. */
  command?: DragCommand | null;
  /** Tâm vật mỗi khi vật di chuyển (kéo, trượt, đi theo `command`). */
  onPosition?(center: Point): void;
  /** Đổi giá trị này để đưa vật về chỗ cũ ngay (lượt mới). */
  resetKey?: string | number;
  viewRef?: React.RefObject<ViewHandle | null>;
  qaId?: string;
  qaData?: unknown;
  testID?: string;
  children?: React.ReactNode;
}

/** Vật kéo-thả dùng chung. Không bao giờ tự di chuyển tới đáp án: chỉ đi theo tay bé hoặc trượt về chỗ cũ. */
export function DragActor(props: DragActorProps) {
  const { id, home, width, height, resetKey, viewRef, qaId, qaData, testID, children } = props;
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [dragging, setDragging] = useState(false);
  const live = useRef(props);
  live.current = props;
  /** Số lần cầm vật: lời chấm của lần trước xong muộn thì không được kéo vật khỏi tay bé. */
  const grab = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const p = live.current;
      if (p.lock.current === p.id) p.lock.current = null;
    };
  }, []);
  /** Vùng vật đang đậu lại sau khi thả đúng; null = đang ở chỗ gốc. */
  const rest = useRef<number | null>(null);
  useEffect(() => {
    rest.current = null;
    pan.stopAnimation();
    pan.setValue({ x: 0, y: 0 });
  }, [resetKey, pan]);

  // Sân chơi đổi cỡ giữa lượt (xoay máy, chia đôi màn): độ dời cũ tính theo hình học cũ nên đặt lại ngay vào
  // chỗ đang đậu theo hình học mới. Không cắt ngang tay bé đang cầm hay chặng đi do game điều khiển.
  const seenHome = useRef(home);
  useEffect(() => {
    if (seenHome.current.x === home.x && seenHome.current.y === home.y) return;
    seenHome.current = home;
    const p = live.current;
    if (p.lock.current === p.id || p.command) return;
    const at = rest.current === null ? undefined : p.zones[rest.current];
    pan.stopAnimation();
    pan.setValue(at ? { x: at.x - home.x, y: at.y - home.y } : { x: 0, y: 0 });
  }, [home.x, home.y, pan]);

  useEffect(() => {
    const id = pan.addListener((v) => {
      const p = live.current;
      p.onPosition?.({ x: p.home.x + v.x, y: p.home.y + v.y });
    });
    return () => pan.removeListener(id);
  }, [pan]);

  const { command } = props;
  useEffect(() => {
    if (!command) return undefined;
    const p = live.current;
    const move = Animated.timing(pan, { toValue: { x: command.x - p.home.x, y: command.y - p.home.y }, duration: command.ms, easing: Easing.inOut(Easing.quad), useNativeDriver: false });
    move.start();
    return () => move.stop();
  }, [command, pan]);

  const responder = useMemo(() => {
    const at = (dx: number, dy: number): Point => {
      const p = live.current;
      const want = { x: p.home.x + dx, y: p.home.y + dy };
      return p.constrain ? p.constrain(want) : want;
    };
    const slide = (to: Point) => {
      if (alive.current) Animated.spring(pan, { toValue: { x: to.x - live.current.home.x, y: to.y - live.current.home.y }, useNativeDriver: false }).start();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => {
        const p = live.current;
        if (p.lock.current || p.disabled?.()) return false;
        p.lock.current = p.id;
        return true;
      },
      onPanResponderGrant: () => {
        grab.current += 1;
        rest.current = null;
        setDragging(true);
        live.current.onStart?.();
      },
      onPanResponderMove: (_, g) => {
        const c = at(toStage(g.dx), toStage(g.dy));
        pan.setValue({ x: c.x - live.current.home.x, y: c.y - live.current.home.y });
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () => {
        live.current.lock.current = null;
        setDragging(false);
        slide(live.current.home);
      },
      onPanResponderRelease: async (_, g) => {
        const p = live.current;
        p.lock.current = null;
        setDragging(false);
        const dx = toStage(g.dx);
        const dy = toStage(g.dy);
        if (Math.hypot(dx, dy) < TAP_SLOP) {
          slide(p.home);
          p.onTap?.();
          return;
        }
        const mine = grab.current;
        const drop = at(dx, dy);
        const z = dropIndex(p.home, drop, p.zones, p.radius);
        // Giữ vật ở chỗ thả trong lúc game chấm, rồi mới trượt vào/về.
        pan.setValue({ x: drop.x - p.home.x, y: drop.y - p.home.y });
        const stay = z >= 0 && (await p.onDrop(z));
        if (grab.current !== mine || stay === 'hold') return;
        if (stay) rest.current = z;
        // Lấy hình học mới nhất: sân có thể đã đổi cỡ trong lúc game chấm.
        slide(stay ? (live.current.zones[z] ?? p.zones[z]) : live.current.home);
      },
    });
  }, [pan]);

  return (
    <Animated.View
      ref={viewRef as never}
      collapsable={false}
      testID={testID ?? `drag-${id}`}
      {...responder.panHandlers}
      style={[
        styles.abs,
        { left: home.x - width / 2, top: home.y - height / 2, width, height, zIndex: dragging ? 20 : 5 },
        { transform: [...pan.getTranslateTransform(), { scale: dragging ? 1.07 : 1 }] },
      ]}
    >
      <View pointerEvents="none" style={styles.center}>{children}</View>
      <QaTarget id={qaId} data={qaData} />
    </Animated.View>
  );
}

/** Vùng thả (hoặc một chỗ đứng cố định) đặt theo tâm; mang testID vùng cho bộ chạy QA. */
export const Zone = React.forwardRef<ViewHandle, { at: Point; width: number; height: number; qaId?: string; style?: object; testID?: string; children?: React.ReactNode }>(
  function Zone({ at, width, height, qaId, style, testID, children }, ref) {
    return (
      <View ref={ref} collapsable={false} testID={testID} style={[styles.abs, { left: at.x - width / 2, top: at.y - height / 2, width, height }, style]}>
        {children}
        <QaTarget id={qaId} />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  abs: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
