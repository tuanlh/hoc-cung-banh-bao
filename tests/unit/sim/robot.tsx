// Robot chơi hộ cho test giả lập: chỉ dùng những gì bộ chạy QA trên máy cũng thấy (QaTarget) và đi qua đúng handler
// chạm/kéo của game (Pressable.onPress, PanResponder.create), không gọi thẳng hàm nội bộ.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

type Node = { props: Record<string, any>; parent: Node | null };

export type PanConfig = Record<string, ((...a: any[]) => unknown) | undefined>;

export const tick = async (ms: number) => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
};

const first = (id: string | RegExp): Node | undefined => screen.queryAllByTestId(id)[0] as unknown as Node | undefined;

function upTo(node: Node | null | undefined, has: (p: Record<string, any>) => boolean): Node | undefined {
  for (let n = node ?? null; n; n = n.parent) if (has(n.props)) return n;
  return undefined;
}

type Box = { left?: number; top?: number; width?: number; height?: number };
const box = (n: Node) => StyleSheet.flatten(n.props.style) as Box;
const sized = (b: Box) => typeof b.width === 'number' && typeof b.height === 'number';
const pos = (b: Box, centered: boolean) => ({ x: (b.left ?? 0) + (centered ? b.width! / 2 : 0), y: (b.top ?? 0) + (centered ? b.height! / 2 : 0) });

/** Phát `onLayout` cho mọi view đang chờ kích thước (mỗi view một lần). */
export async function layoutAll(done: WeakSet<object>, size = { width: 760, height: 300 }) {
  const pending: Node[] = [];
  const walk = (n: any) => {
    if (!n || typeof n === 'string') return;
    if (typeof n.props?.onLayout === 'function' && !done.has(n.props.onLayout)) pending.push(n);
    (n.children ?? []).forEach(walk);
  };
  walk((screen as any).container);
  for (const n of pending) {
    done.add(n.props.onLayout);
    await act(async () => {
      n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, ...size } } });
    });
  }
}

/** Một thao tác của bé theo QaTarget đang hiện. Trả về loại thao tác, hoặc undefined nếu chưa có gì để làm. */
export async function act1(which: 'correct' | 'wrong' = 'correct'): Promise<'tap' | 'drag' | 'trace' | undefined> {
  const trace = first('qa-trace-board');
  if (trace) {
    if (which !== 'correct') return undefined;
    const pan = upTo(trace, (p) => !!p.__pan)!.props.__pan as PanConfig;
    const path = trace.props.qaData.path as [number, number][];
    const ev = ([x, y]: number[]) => ({ nativeEvent: { locationX: x, locationY: y } });
    await act(async () => {
      pan.onPanResponderGrant!(ev(path[0]), {});
      for (const p of path.slice(1)) pan.onPanResponderMove!(ev(p), {});
      pan.onPanResponderRelease!(ev(path[path.length - 1]), {});
    });
    return 'trace';
  }
  const source = first("target-correct");
  // Chỉ coi là kéo-thả khi bộ nhận cử chỉ có xử lý lúc nhả tay (bảng nối điểm chỉ theo dõi ngón lướt qua).
  const dragged = upTo(source, (p) => !!p.__pan?.onPanResponderRelease);
  if (dragged) {
    const zone = first(which === 'correct' ? 'target-zone-correct' : /^target-zone-wrong-\d+$/);
    // Ghép hình không có vùng sai: thả thật xa để thử trượt về.
    const zoneBox = zone ? box(upTo(zone.parent, (p) => (StyleSheet.flatten(p.style) as { left?: number })?.left !== undefined)!) : undefined;
    // Vật và vùng đều có kích thước thì so tâm với tâm; không thì so góc trên-trái như cũ.
    const centered = sized(box(dragged)) && (!zoneBox || sized(zoneBox));
    const from = pos(box(dragged), centered);
    const to = zoneBox ? pos(zoneBox, centered) : which === 'wrong' ? { x: from.x + 9000, y: from.y } : undefined;
    if (!to) return undefined;
    const g = { dx: to.x - from.x, dy: to.y - from.y };
    const pan = dragged.props.__pan as PanConfig;
    if (pan.onStartShouldSetPanResponder && !pan.onStartShouldSetPanResponder({}, g)) return undefined;
    await act(async () => {
      pan.onPanResponderGrant?.({}, g);
      void pan.onPanResponderRelease!({}, g);
    });
    return 'drag';
  }
  const target = which === 'correct' ? source : first(/^target-wrong-\d+$/);
  if (!target) return undefined;
  const pressable = upTo(target, (p) => p.accessibilityState !== undefined);
  if (pressable?.props.accessibilityState?.disabled) return undefined;
  await fireEvent.press(target as never);
  return 'tap';
}
