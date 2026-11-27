// Lớp đồ hoạ Skia (vẽ GPU): nền nước/trời đêm chuyển động rất chậm, đường đi, dây, hạt nổ. Không bao giờ nhận chạm.
import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Canvas, Circle, DashPathEffect, Group, LinearGradient, Path, Rect, vec } from '@shopify/react-native-skia';
import { Easing, useDerivedValue, useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';
import { useViewport } from '../../../core/ui-kit';
import { sceneAnimated } from './calm';
import type { Point } from './motion';

function Layer({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID={testID}>
      <Canvas style={StyleSheet.absoluteFill}>{children}</Canvas>
    </View>
  );
}

export function wavePath(width: number, y: number, amp: number, len: number, bottom: number): string {
  let d = `M ${-len * 2} ${y}`;
  for (let x = -len * 2; x < width + len * 2; x += len) d += ` q ${len / 4} ${-amp} ${len / 2} 0 q ${len / 4} ${amp} ${len / 2} 0`;
  return `${d} L ${width + len * 3} ${bottom} L ${-len * 2} ${bottom} Z`;
}

export type BackdropKind = 'pond' | 'underwater' | 'night' | 'sky' | 'meadow';

const PALETTE: Record<BackdropKind, { sky: [string, string]; waves: string[]; dots: string; dotCount: number; waveFrom: number }> = {
  pond: { sky: ['#CDEFFF', '#8FD3F4'], waves: ['rgba(80,170,225,0.45)', 'rgba(52,140,205,0.45)', 'rgba(36,116,184,0.5)'], dots: 'rgba(255,255,255,0.55)', dotCount: 10, waveFrom: 0.22 },
  underwater: { sky: ['#9BE0F0', '#2F86B7'], waves: ['rgba(30,110,160,0.25)', 'rgba(20,90,140,0.3)'], dots: 'rgba(255,255,255,0.45)', dotCount: 18, waveFrom: 0.8 },
  night: { sky: ['#1F2A5C', '#4B3F8F'], waves: ['rgba(30,60,90,0.6)', 'rgba(20,45,75,0.7)'], dots: 'rgba(255,244,180,0.9)', dotCount: 26, waveFrom: 0.86 },
  sky: { sky: ['#BFE6FF', '#FFF4D6'], waves: ['rgba(150,215,150,0.55)', 'rgba(110,195,120,0.65)'], dots: 'rgba(255,255,255,0.8)', dotCount: 8, waveFrom: 0.84 },
  meadow: { sky: ['#D8F3FF', '#EAF8D8'], waves: ['rgba(160,215,130,0.55)', 'rgba(130,200,110,0.55)'], dots: 'rgba(255,214,102,0.8)', dotCount: 10, waveFrom: 0.78 },
};

/** Nền game muốn dùng: nền vẽ Skia hoặc ảnh cảnh. */
export type SceneBackdrop = { kind: BackdropKind } | { image: number; testID: string; anchor?: ImageAnchor };

/** Ảnh cảnh có chi tiết ở một mép (vd cầu cảng bên trái): giữ mép đó khi màn hẹp hơn ảnh thay vì cắt đều hai bên. */
export interface ImageAnchor {
  /** Tỉ lệ rộng/cao của ảnh. */
  aspect: number;
  /** 0 = giữ mép trái, 0.5 = cắt đều (như resizeMode cover), 1 = giữ mép phải. */
  x: number;
}

/** Khung vẽ ảnh phủ kín (width × height), cắt dọc đều hai bên, cắt ngang theo `anchor.x`. */
export function coverRect(width: number, height: number, anchor: ImageAnchor) {
  const w = Math.max(width, height * anchor.aspect);
  const h = w / anchor.aspect;
  return { left: (width - w) * anchor.x, top: (height - h) / 2, width: w, height: h };
}

/**
 * Chỗ vẽ nền toàn màn hình do GameHost cung cấp: game nằm trong lề an toàn nên nếu tự vẽ nền thì nền thành một khung
 * hộp. Game chỉ khai nền muốn dùng; không có host (test rời, xem thử) thì nền vẽ ngay tại chỗ.
 */
export const BackdropHostContext = createContext<((b: SceneBackdrop | null) => void) | null>(null);

/** Nền vẽ bằng Skia; chuyển động rất chậm để không gây phân tâm. */
export function Backdrop({ kind, width, height }: { kind: BackdropKind; width: number; height: number }) {
  const host = useContext(BackdropHostContext);
  useEffect(() => {
    if (!host) return undefined;
    host({ kind });
    return () => host(null);
  }, [host, kind]);
  return host ? null : <BackdropCanvas kind={kind} width={width} height={height} />;
}

/** Ảnh cảnh làm nền của game (khám phá cảnh). */
export function SceneImage({ source, testID, anchor }: { source: number; testID: string; anchor?: ImageAnchor }) {
  const host = useContext(BackdropHostContext);
  useEffect(() => {
    if (!host) return undefined;
    host({ image: source, testID, anchor });
    return () => host(null);
  }, [host, source, testID, anchor]);
  return host ? null : <Image source={source} style={styles.cover} resizeMode="cover" fadeDuration={0} testID={testID} />;
}

/** GameHost dùng để vẽ nền đã khai, tràn toàn màn hình. */
export function FullScreenBackdrop({ backdrop }: { backdrop: SceneBackdrop }) {
  const { width, height } = useViewport();
  if ('kind' in backdrop) return <BackdropCanvas kind={backdrop.kind} width={width} height={height} />;
  const style = backdrop.anchor ? [styles.anchored, coverRect(width, height, backdrop.anchor)] : styles.cover;
  return <Image source={backdrop.image} style={style} resizeMode="cover" fadeDuration={0} testID={backdrop.testID} />;
}

const styles = StyleSheet.create({ cover: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }, anchored: { position: 'absolute' } });

function BackdropCanvas({ kind, width, height }: { kind: BackdropKind; width: number; height: number }) {
  const p = PALETTE[kind];
  const t = useSharedValue(0);
  useFrameCallback((f) => {
    'worklet';
    t.value += Math.min(f.timeSincePreviousFrame ?? 16, 48);
  }, sceneAnimated());
  const right = useDerivedValue(() => [{ translateX: (t.value / 90) % 160 }]);
  const left = useDerivedValue(() => [{ translateX: -((t.value / 130) % 160) }]);
  const slow = useDerivedValue(() => [{ translateX: (t.value / 170) % 160 }]);
  const bubbles = useDerivedValue(() => [{ translateY: -((t.value / 110) % 40) }]);
  const waves = useMemo(
    () => p.waves.map((color, i) => ({ color, d: wavePath(width, height * (p.waveFrom + (i * (1 - p.waveFrom)) / (p.waves.length + 0.4)), 10 + i * 3, 160, height + 20) })),
    [p, width, height],
  );
  const dots = useMemo(
    () => Array.from({ length: p.dotCount }, (_, i) => ({ x: (((i * 137.5) % 100) / 100) * width, y: (((i * 61.8) % 100) / 100) * height * 0.9 + 20, r: 2 + (i % 4) * 1.6 })),
    [p, width, height],
  );
  if (width <= 0 || height <= 0) return null;
  const drift = [right, left, slow];
  return (
    <Layer testID={`backdrop-${kind}`}>
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={p.sky} />
      </Rect>
      {waves.map((w, i) => (
        <Group key={i} transform={drift[i % 3]}>
          <Path path={w.d} color={w.color} />
        </Group>
      ))}
      <Group transform={bubbles}>
        {dots.map((d, i) => (
          <Circle key={i} cx={d.x} cy={d.y} r={d.r} color={p.dots} />
        ))}
      </Group>
    </Layer>
  );
}

export interface SceneLine {
  d: string;
  color: string;
  width: number;
  dash?: [number, number];
  fill?: boolean;
}

/** Vẽ các nét/đa giác theo chuỗi path SVG. */
export function Lines({ lines }: { lines: SceneLine[] }) {
  return (
    <Layer testID="scene-lines">
      {lines.map((l, i) => (
        <Path key={i} path={l.d} color={l.color} style={l.fill ? 'fill' : 'stroke'} strokeWidth={l.width} strokeCap="round" strokeJoin="round">
          {l.dash ? <DashPathEffect intervals={l.dash} /> : null}
        </Path>
      ))}
    </Layer>
  );
}

export const polylinePath = (pts: Point[], close = false) => pts.map((p, i) => `${i ? 'L' : 'M'} ${Math.round(p.x)} ${Math.round(p.y)}`).join(' ') + (close ? ' Z' : '');

const SPARKS = ['#FF9F1C', '#2EC4B6', '#FFD166', '#C9A6F5', '#FF7B9C'];
export const BURST_MS = 700;

/** Hạt nổ một lần tại (x, y). */
export function Burst({ x, y }: { x: number; y: number }) {
  const k = useSharedValue(0);
  useEffect(() => {
    k.value = withTiming(1, { duration: BURST_MS, easing: Easing.out(Easing.cubic) });
  }, [k]);
  const grow = useDerivedValue(() => [{ translateX: x }, { translateY: y }, { scale: 0.2 + k.value }]);
  const fade = useDerivedValue(() => 1 - k.value);
  return (
    <Layer testID="burst">
      <Group transform={grow} opacity={fade}>
        {Array.from({ length: 12 }, (_, i) => (
          <Circle key={i} cx={Math.cos((i / 12) * Math.PI * 2) * 70} cy={Math.sin((i / 12) * Math.PI * 2) * 70} r={i % 2 ? 8 : 12} color={SPARKS[i % SPARKS.length]} />
        ))}
      </Group>
    </Layer>
  );
}
