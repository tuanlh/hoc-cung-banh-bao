// Responsive: sân khấu ảo, số đo màn, bố cục game và thao tác chạm/kéo phải đúng trên mọi cỡ cửa sổ.
import React, { useContext } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import {
  computeMetrics, computeViewport, FRAME_MAX_TALL, FRAME_MIN, HoldButton, navCornerTop, PagedChoices, setStageScaleForTest, StageViewport,
  stageScale, theme, toStage, toStagePoint, toStageRect, useStageNativeMode, useViewport,
} from '../../src/core/ui-kit';
import { RESIZE_SETTLE_MS } from '../../src/core/ui-kit/viewport';
import { BOB, catchLayout } from '../../src/games/catch-gift';
import { DOT, dotRing } from '../../src/games/connect-dots';
import { DragActor } from '../../src/games/engine/scene/DragActor';
import { coverRect } from '../../src/games/engine/scene/fx';
import { sceneSpots } from '../../src/games/explore-scene';
import { fishingLayout, LAKE_ANCHOR } from '../../src/games/fishing';
import { boardSize, JIGSAW_GAP } from '../../src/games/jigsaw';
import { balloonLayout } from '../../src/games/pop-balloons';
import { videoFrame, videoPlacement } from '../../src/games/video';

jest.mock('../../src/core/audio', () => ({ AudioManager: { play: jest.fn(() => Promise.resolve()), isVoicePlaying: false } }));

/** Cửa sổ thật (dp): điện thoại nhỏ → tablet, màn gập, dọc, chia đôi màn. */
const WINDOWS: [number, number][] = [
  [640, 360], [732, 412], [800, 360], [915, 412], [960, 540], [1024, 768], [1280, 800], [841, 701], [701, 841], [800, 1280], [600, 960], [640, 800], [400, 360],
];
/** Vùng chơi (khung nội dung) sinh ra từ các cỡ trên: thấp nhất, bè, 16:9, 16:10/4:3 và cao nhất. */
const BOXES: [number, number][] = [[752, 316], [816, 316], [752, 406], [752, 456], [752, 511]];

afterEach(() => setStageScaleForTest(1));

describe('sân khấu ảo', () => {
  it.each(WINDOWS)('%ix%i: mặt phẳng logic phủ kín cửa sổ và không nhỏ hơn cỡ tham chiếu 800x360', (w, h) => {
    const v = computeViewport(w, h);
    expect(v.scale).toBeGreaterThanOrEqual(0.5);
    expect(v.scale).toBeLessThanOrEqual(2);
    expect(v.width * v.scale).toBeCloseTo(w, 6);
    expect(v.height * v.scale).toBeCloseTo(h, 6);
    expect(v.width).toBeGreaterThanOrEqual(800 * 0.99);
    expect(v.height).toBeGreaterThanOrEqual(360 * 0.99);
    // Vùng chạm 96dp logic không nhỏ hơn 48dp thật (chuẩn tối thiểu của Android) ở mọi cỡ được hỗ trợ.
    expect(theme.touch.min * v.scale).toBeGreaterThanOrEqual(48);
  });

  it('cỡ tham chiếu, cỡ lệch rất ít và chế độ native không phóng', () => {
    expect(computeViewport(800, 360)).toEqual({ width: 800, height: 360, scale: 1 });
    expect(computeViewport(804, 361).scale).toBe(1);
    expect(computeViewport(1280, 800, true)).toEqual({ width: 1280, height: 800, scale: 1 });
    expect(computeViewport(0, 0).scale).toBe(1);
  });

  it('đổi toạ độ cửa sổ sang toạ độ sân khấu', () => {
    setStageScaleForTest(1.6);
    expect(toStage(160)).toBeCloseTo(100);
    expect(toStagePoint({ x: 16, y: 32 })).toEqual({ x: 10, y: 20 });
    expect(toStageRect({ x: 16, y: 32, width: 160, height: 80 })).toEqual({ x: 10, y: 20, width: 100, height: 50 });
  });

  function Probe({ native }: { native?: boolean }) {
    const v = useViewport();
    const insets = useContext(SafeAreaInsetsContext);
    useStageNativeMode(!!native);
    return <Text testID="probe">{JSON.stringify({ v, insets })}</Text>;
  }
  const probe = () => JSON.parse(String(screen.getByTestId('probe').props.children));
  const resize = (width: number, height: number) => fireEvent(screen.getByTestId('stage-window'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height } } });
  const tree = (native: boolean, onResize?: () => void) => (
    <SafeAreaInsetsContext.Provider value={{ top: 16, bottom: 0, left: 32, right: 0 }}>
      <StageViewport onResize={onResize}>
        <Probe native={native} />
      </StageViewport>
    </SafeAreaInsetsContext.Provider>
  );

  it('dàn con trên mặt phẳng logic, phóng quanh tâm và đổi cả lề hệ thống', async () => {
    await render(tree(false));
    await resize(1280, 800);
    const style = StyleSheet.flatten(screen.getByTestId('stage-surface').props.style);
    expect(style).toMatchObject({ left: 240, top: 150, width: 800, height: 500, transform: [{ scale: 1.6 }] });
    expect(probe()).toEqual({ v: { width: 800, height: 500, scale: 1.6 }, insets: { top: 10, bottom: 0, left: 20, right: 0 } });
    expect(stageScale()).toBeCloseTo(1.6);
  });

  it('màn cần điểm ảnh thật tắt phóng; thôi cần thì phóng lại', async () => {
    await render(tree(true));
    await resize(1280, 800);
    expect(probe().v).toEqual({ width: 1280, height: 800, scale: 1 });
    await screen.rerender(tree(false));
    expect(probe().v.scale).toBeCloseTo(1.6);
  });

  it('báo đổi cỡ sau khi cửa sổ đứng yên (để ẩn lại thanh hệ thống), không báo lúc mới dựng', async () => {
    jest.useFakeTimers();
    const onResize = jest.fn();
    await render(tree(false, onResize));
    await act(async () => void jest.advanceTimersByTime(RESIZE_SETTLE_MS * 2));
    expect(onResize).not.toHaveBeenCalled();
    await resize(1280, 800);
    await resize(800, 1280);
    await act(async () => void jest.advanceTimersByTime(RESIZE_SETTLE_MS - 10));
    expect(onResize).not.toHaveBeenCalled();
    await act(async () => void jest.advanceTimersByTime(20));
    expect(onResize).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});

describe('số đo màn trên mọi cỡ', () => {
  it.each(WINDOWS)('%ix%i: khung nội dung đủ lớn, không quá cao, nút góc vẫn ở mép thật', (w, h) => {
    const v = computeViewport(w, h);
    const m = computeMetrics(v.width, v.height);
    expect(m.edge).toEqual({ top: 28, bottom: 16, left: 24, right: 24 });
    expect(m.contentWidth).toBeGreaterThanOrEqual(FRAME_MIN.width * 0.98);
    expect(m.contentHeight).toBeGreaterThanOrEqual(FRAME_MIN.height * 0.98);
    expect(m.contentHeight).toBeLessThanOrEqual(Math.max(FRAME_MIN.height, m.contentWidth * FRAME_MAX_TALL) + 1);
    // Khung nằm giữa phần an toàn.
    expect(Math.abs(m.margin.top - m.edge.top - (m.margin.bottom - m.edge.bottom))).toBeLessThanOrEqual(1);
  });

  it('ở cỡ tham chiếu khung trùng đúng vùng an toàn (bố cục đã QA không đổi)', () => {
    const m = computeMetrics(800, 360);
    expect(m.margin).toEqual(m.edge);
    expect([m.contentWidth, m.contentHeight]).toEqual([752, 316]);
  });
});

describe('bố cục game trong mọi vùng chơi', () => {
  const inside = (p: { x: number; y: number }, halfW: number, halfH: number, [w, h]: [number, number]) => {
    expect(p.x - halfW).toBeGreaterThanOrEqual(-1);
    expect(p.x + halfW).toBeLessThanOrEqual(w + 1);
    expect(p.y - halfH).toBeGreaterThanOrEqual(-1);
    expect(p.y + halfH).toBeLessThanOrEqual(h + 1);
  };

  it.each(BOXES)('%ix%i: hứng quà, câu cá, nối điểm, khám phá cảnh, ghép hình, bóng bay nằm trọn trong sân', (w, h) => {
    const box: [number, number] = [w, h];
    for (const n of [2, 3]) {
      const c = catchLayout(w, h, n);
      c.spots.forEach((s) => inside(s, c.size / 2, c.size / 2, box));
      inside(c.home, c.basket / 2, c.basket / 2, box);
      expect(c.home.y - c.basket / 2).toBeGreaterThanOrEqual(c.spots[0].y + c.size / 2 + BOB);

      const f = fishingLayout(w, h, n);
      f.fish.forEach((s) => inside(s, f.fishSize / 2, f.fishSize / 2, box));
      inside(f.hook, f.hookSize / 2, f.hookSize / 2, box);
      inside(f.bucket, f.bucket.size / 2, f.bucket.size / 2, box);
      expect(f.fish[0].x - f.fishSize / 2).toBeGreaterThanOrEqual(f.hook.x + f.hookSize / 2);
    }
    for (let n = 5; n <= 8; n++) {
      const dots = dotRing(n, w, h);
      dots.forEach((d) => inside(d, DOT / 2, DOT / 2, box));
      dots.forEach((a, i) => dots.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(DOT)));
    }
    for (let n = 2; n <= 6; n++) sceneSpots(n, w, h).forEach((s) => inside(s, 0, 0, box));
    const board = boardSize(w, h);
    expect(board).toBeLessThanOrEqual(h);
    expect(board * 2 + JIGSAW_GAP).toBeLessThanOrEqual(w);
    const metrics = computeMetrics(w + 48, h + 44);
    for (const count of [2, 3]) {
      for (const glyph of [false, true]) {
        const { bw, inset } = balloonLayout(metrics, count, glyph);
        expect(inset + count * bw + (count - 1) * theme.touch.gap).toBeLessThanOrEqual(metrics.contentWidth);
      }
    }
  });

  it.each([[800, 360], [800, 450], [800, 500], [800, 600], [800, 1280], [1066, 360]])('video bài học trên mặt phẳng %ix%i', (w, h) => {
    const m = computeMetrics(w, h);
    const { size, shift } = videoPlacement(h, m);
    const top = m.margin.top + (m.contentHeight - size.height) / 2 + shift;
    expect(top + size.height).toBeLessThanOrEqual(h - m.edge.bottom + 1);
    expect(size.width).toBeLessThanOrEqual(m.contentWidth);
    if (h >= 450) expect(top).toBeGreaterThanOrEqual(navCornerTop(m.edge) + theme.aux.back); // không đè nút nhà/quay lại
    else expect({ size, shift }).toEqual({ size: videoFrame(m.contentWidth, m.contentHeight), shift: 0 }); // màn thấp: giữ khung lớn nhất
  });

  it('ảnh hồ luôn phủ kín và giữ mép trái (cầu gỗ) trên màn hẹp hơn ảnh', () => {
    for (const [w, h] of [[800, 360], [800, 500], [800, 600], [800, 1280]]) {
      const r = coverRect(w, h, LAKE_ANCHOR);
      expect(r.left).toBeCloseTo(0);
      expect(r.top).toBeLessThanOrEqual(0.01);
      expect(r.width).toBeGreaterThanOrEqual(w - 0.01);
      expect(r.height).toBeGreaterThanOrEqual(h - 0.01);
    }
    // Cỡ tham chiếu: y hệt resizeMode="cover" cũ.
    expect(coverRect(800, 360, LAKE_ANCHOR)).toEqual({ left: 0, top: -45, width: 800, height: 450 });
  });
});

describe('chạm và kéo khi giao diện đang phóng/thu', () => {
  const realCreate = PanResponder.create;
  let configs: Parameters<typeof PanResponder.create>[0][] = [];
  beforeEach(() => {
    configs = [];
    jest.spyOn(PanResponder, 'create').mockImplementation((c) => {
      configs.push(c);
      return realCreate(c);
    });
  });
  afterEach(() => jest.restoreAllMocks());
  const gesture = (dx: number, dy = 0) => ({ dx, dy }) as never;
  const ev = {} as never;

  it.each([0.8, 1, 1.6, 2])('tỉ lệ %f: kéo đúng quãng NGÓN TAY đi trên màn thì thả trúng đích', async (s) => {
    setStageScaleForTest(s);
    const onDrop = jest.fn(() => Promise.resolve(false));
    await render(<DragActor id="a" home={{ x: 100, y: 100 }} width={96} height={96} zones={[{ x: 400, y: 100 }]} radius={60} lock={{ current: null }} onDrop={onDrop} />);
    const pan = configs[configs.length - 1];
    await act(async () => {
      pan.onPanResponderGrant!(ev, gesture(0));
      await pan.onPanResponderRelease!(ev, gesture(300 * s));
    });
    expect(onDrop).toHaveBeenCalledWith(0);
  });

  it('sân đổi cỡ sau khi thả đúng: vật đậu theo vị trí mới của đích', async () => {
    jest.useFakeTimers();
    const seen: { x: number; y: number }[] = [];
    const props = { id: 'a', width: 96, height: 96, radius: 60, lock: { current: null }, onDrop: () => Promise.resolve(true), onPosition: (p: { x: number; y: number }) => seen.push(p) };
    await render(<DragActor {...props} home={{ x: 100, y: 100 }} zones={[{ x: 400, y: 100 }]} />);
    const pan = configs[configs.length - 1];
    await act(async () => {
      pan.onPanResponderGrant!(ev, gesture(0));
      await pan.onPanResponderRelease!(ev, gesture(300));
    });
    await act(async () => void jest.advanceTimersByTime(2000));
    await screen.rerender(<DragActor {...props} home={{ x: 120, y: 300 }} zones={[{ x: 500, y: 260 }]} />);
    await act(async () => void jest.advanceTimersByTime(50));
    expect(seen[seen.length - 1]).toEqual({ x: 500, y: 260 });
    jest.useRealTimers();
  });

  it.each([[0.5, 40, true], [2, 100, false]])('nút giữ ở tỉ lệ %f: ngưỡng trượt ngón tính theo cỡ trên sân khấu', async (s, moved, cancels) => {
    jest.useFakeTimers();
    setStageScaleForTest(s);
    const done = jest.fn();
    await render(<HoldButton seconds={1} size={96} onComplete={done} testID="h" />);
    const at = (x: number) => ({ nativeEvent: { pageX: x, pageY: 0 } });
    await fireEvent(screen.getByTestId('h'), 'touchStart', at(0));
    await fireEvent(screen.getByTestId('h'), 'touchMove', at(moved));
    await act(async () => void jest.advanceTimersByTime(1100));
    expect(done).toHaveBeenCalledTimes(cancels ? 0 : 1);
    jest.useRealTimers();
  });

  it('vuốt lật trang tính theo quãng trên sân khấu', async () => {
    setStageScaleForTest(2);
    await render(<PagedChoices items={[0, 1, 2, 3, 4]} renderItem={(i: number) => <View key={i} testID={`item-${i}`} />} />);
    const pan = configs[0];
    await act(async () => void pan.onPanResponderRelease!(ev, gesture(-60))); // 30dp logic: chưa đủ
    expect(screen.queryByTestId('item-4')).toBeNull();
    await act(async () => void pan.onPanResponderRelease!(ev, gesture(-100))); // 50dp logic: lật
    expect(screen.queryAllByTestId('item-4').length).toBeGreaterThan(0);
  });
});
