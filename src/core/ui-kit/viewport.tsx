// Sân khấu ảo cho mọi cỡ màn: toàn app được dàn trên một mặt phẳng "dp logic" rồi phóng đều cho vừa cửa sổ thật.
// Mặt phẳng logic KHÔNG BAO GIỜ nhỏ hơn 800×360 (cỡ tham chiếu đã QA), nên màn nhỏ chỉ thu nhỏ đều (không tràn,
// không chồng), màn lớn phóng đều (vật to theo màn), còn tỉ lệ khác 20:9 chỉ dư thêm chiều cao hoặc chiều ngang
// (khung nội dung trong layout.ts gom phần dư đó vào giữa).
//
// Quy tắc cho code trong app:
//  - Cỡ "màn hình" lấy bằng `useViewport()` (KHÔNG dùng useWindowDimensions / Dimensions của react-native).
//  - Toạ độ do hệ điều hành trả về (gestureState.dx/dy, pageX/pageY, measureInWindow) là toạ độ CỬA SỔ thật:
//    phải đổi bằng `toStage*` trước khi dùng làm toạ độ vẽ. `locationX/Y` và onLayout vốn đã là dp logic.
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

export const REF_WIDTH = 800;
export const REF_HEIGHT = 360;
/** Dưới mức này (cửa sổ < 400×180, chỉ gặp khi chia đôi màn rất hẹp) thì không thu thêm nữa. */
export const MIN_SCALE = 0.5;
/** Trần phóng: màn rất lớn không phóng vật quá hai lần cỡ tham chiếu, phần dư thành khoảng thở. */
export const MAX_SCALE = 2;
const SNAP = 0.01;
/** Đợi cửa sổ đứng yên rồi mới báo đổi cỡ (xoay máy bắn nhiều lần đo liên tiếp). */
export const RESIZE_SETTLE_MS = 400;

export interface Viewport {
  /** Cỡ mặt phẳng logic (dp logic). */
  width: number;
  height: number;
  /** 1 dp logic = `scale` dp thật. */
  scale: number;
}

/** `native` = không phóng (dp logic trùng dp thật). */
export function computeViewport(windowWidth: number, windowHeight: number, native = false): Viewport {
  let scale = 1;
  if (!native && windowWidth > 0 && windowHeight > 0) {
    scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, windowWidth / REF_WIDTH, windowHeight / REF_HEIGHT));
    if (Math.abs(scale - 1) < SNAP) scale = 1;
  }
  return { width: windowWidth / scale, height: windowHeight / scale, scale };
}

// Chỉ có một sân khấu trong app: giữ tỉ lệ hiện tại để các handler chạm (tạo một lần, ngoài vòng render) đọc được.
let current = 1;
export const stageScale = () => current;
/** Dành cho test: đặt tỉ lệ khi không dựng <StageViewport>. */
export const setStageScaleForTest = (s: number) => {
  current = s;
};
/** Độ dài cửa sổ thật → dp logic. */
export const toStage = (v: number) => v / current;
export const toStagePoint = (p: { x: number; y: number }) => ({ x: p.x / current, y: p.y / current });
export const toStageRect = (r: { x: number; y: number; width: number; height: number }) => ({
  x: r.x / current,
  y: r.y / current,
  width: r.width / current,
  height: r.height / current,
});

const ViewportContext = createContext<Viewport | null>(null);
const NativeModeContext = createContext<(() => () => void) | null>(null);

/** Cỡ "màn hình" mà giao diện được dàn trên đó. Không có sân khấu (test rời) thì là cỡ cửa sổ. */
export function useViewport(): Viewport {
  const stage = useContext(ViewportContext);
  const window = useWindowDimensions();
  return stage ?? { width: window.width, height: window.height, scale: 1 };
}

/**
 * Màn cần vẽ đúng điểm ảnh thật (video cuộc gọi, khung camera) tắt phóng trong lúc còn hiển thị: chất lượng hình
 * giữ nguyên như khi không có sân khấu ảo.
 */
export function useStageNativeMode(active: boolean): void {
  const request = useContext(NativeModeContext);
  useLayoutEffect(() => (active && request ? request() : undefined), [active, request]);
}

export function StageViewport({ children, onResize }: { children: React.ReactNode; onResize?(): void }) {
  const window = useWindowDimensions();
  // Cỡ thật của vùng gốc (đúng cả khi chia đôi màn); trước lần đo đầu dùng cỡ cửa sổ.
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const [nativeHolds, setNativeHolds] = useState(0);
  const size = box ?? window;
  const vp = useMemo(() => computeViewport(size.width, size.height, nativeHolds > 0), [size.width, size.height, nativeHolds]);
  current = vp.scale;
  useLayoutEffect(() => () => {
    current = 1;
  }, []);

  // Android hiện lại thanh hệ thống khi cửa sổ đổi cỡ (xoay máy, chia đôi màn): báo cho app ẩn lại. Không báo lúc mới dựng.
  const seen = useRef<string | null>(null);
  const resized = useRef(onResize);
  resized.current = onResize;
  useEffect(() => {
    const key = `${Math.round(size.width)}x${Math.round(size.height)}`;
    if (seen.current === null || seen.current === key) {
      seen.current = key;
      return undefined;
    }
    const t = setTimeout(() => {
      seen.current = key;
      resized.current?.();
    }, RESIZE_SETTLE_MS);
    return () => clearTimeout(t);
  }, [size.width, size.height]);

  const requestNative = useCallback(() => {
    setNativeHolds((n) => n + 1);
    return () => setNativeHolds((n) => n - 1);
  }, []);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width <= 0 || height <= 0) return;
    setBox((b) => (b && b.width === width && b.height === height ? b : { width, height }));
  }, []);

  const insets = useContext(SafeAreaInsetsContext);
  const stageInsets = useMemo(
    () => (insets ? { top: insets.top / vp.scale, bottom: insets.bottom / vp.scale, left: insets.left / vp.scale, right: insets.right / vp.scale } : insets),
    [insets, vp.scale],
  );

  return (
    <View style={styles.window} onLayout={onLayout} testID="stage-window">
      {/* Luôn giữ đúng một cây view này: bọc có điều kiện sẽ dựng lại cả app khi xoay máy và mất lượt đang chơi. */}
      <View
        testID="stage-surface"
        style={[
          styles.surface,
          // Phóng quanh tâm: đặt tâm trùng tâm cửa sổ thì góc (0,0) logic trùng góc (0,0) cửa sổ.
          { left: (size.width - vp.width) / 2, top: (size.height - vp.height) / 2, width: vp.width, height: vp.height, transform: [{ scale: vp.scale }] },
        ]}
      >
        <NativeModeContext.Provider value={requestNative}>
          <ViewportContext.Provider value={vp}>
            <SafeAreaInsetsContext.Provider value={stageInsets}>{children}</SafeAreaInsetsContext.Provider>
          </ViewportContext.Provider>
        </NativeModeContext.Provider>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ window: { flex: 1, overflow: 'hidden' }, surface: { position: 'absolute' } });
