// Toán chuyển động thuần (không phụ thuộc React): dùng được cả trên UI thread (worklet) và trong unit test.
// Luật "chuyển động không gây áp lực" (constitution II): tốc độ ≤ 1/4 chiều rộng màn mỗi giây, vật không rời màn.

export interface Point {
  x: number;
  y: number;
}

export type Motion =
  | { kind: 'still' }
  /** Đung đưa tại chỗ. */
  | { kind: 'bob'; ampX?: number; ampY: number; periodMs: number; phase?: number; tilt?: number }
  /** Bơi qua lại quanh chỗ đứng; `flip` cho biết đang bơi sang trái. */
  | { kind: 'swim'; range: number; ampY: number; periodMs: number; phase?: number }
  /** Rơi chậm từ phía trên `from` dp xuống chỗ đứng rồi lơ lửng (không bao giờ rơi mất). */
  | { kind: 'descend'; from: number; durationMs: number; ampY: number; periodMs: number; phase?: number };

export interface Pose {
  x: number;
  y: number;
  rot: number;
  /** 1 = nhìn sang phải, -1 = nhìn sang trái. */
  flip: number;
}

export const MAX_SPEED_RATIO = 0.25;

export function poseAt(m: Motion, t: number): Pose {
  'worklet';
  if (m.kind === 'still') return { x: 0, y: 0, rot: 0, flip: 1 };
  const w = (2 * Math.PI * t) / m.periodMs + (m.phase ?? 0);
  if (m.kind === 'bob') {
    return { x: (m.ampX ?? 0) * Math.cos(w * 0.7), y: m.ampY * Math.sin(w), rot: (m.tilt ?? 0) * Math.sin(w * 0.8), flip: 1 };
  }
  if (m.kind === 'swim') {
    return { x: m.range * Math.sin(w), y: m.ampY * Math.sin(w * 2), rot: 0, flip: Math.cos(w) >= 0 ? 1 : -1 };
  }
  const k = Math.min(1, Math.max(0, t / m.durationMs));
  const eased = 1 - (1 - k) * (1 - k);
  return { x: 0, y: -m.from * (1 - eased) + m.ampY * Math.sin(w) * k, rot: 3 * Math.sin(w * 0.6), flip: 1 };
}

/** Tốc độ lớn nhất (dp/giây) của một chuyển động: dùng để kiểm luật tốc độ. */
export function peakSpeed(m: Motion, stepMs = 16, spanMs = 20_000): number {
  let prev = poseAt(m, 0);
  let max = 0;
  for (let t = stepMs; t <= spanMs; t += stepMs) {
    const p = poseAt(m, t);
    max = Math.max(max, (Math.hypot(p.x - prev.x, p.y - prev.y) * 1000) / stepMs);
    prev = p;
  }
  return max;
}

/** Điểm gần `p` nhất trên đường gấp khúc. */
export function nearestOnPolyline(p: Point, pts: Point[]): Point & { dist: number; progress: number } {
  let best = { x: pts[0].x, y: pts[0].y, dist: Math.hypot(p.x - pts[0].x, p.y - pts[0].y), progress: 0 };
  let total = 0;
  const lens = pts.slice(1).map((b, i) => Math.hypot(b.x - pts[i].x, b.y - pts[i].y));
  const sum = lens.reduce((a, b) => a + b, 0) || 1;
  for (let i = 0; i < lens.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len2 = lens[i] * lens[i] || 1;
    const k = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2));
    const x = a.x + (b.x - a.x) * k;
    const y = a.y + (b.y - a.y) * k;
    const dist = Math.hypot(p.x - x, p.y - y);
    if (dist < best.dist) best = { x, y, dist, progress: (total + lens[i] * k) / sum };
    total += lens[i];
  }
  return best;
}

/** Lấy mẫu đường cong Bezier bậc 3 thành đường gấp khúc. */
export function bezier(a: Point, c1: Point, c2: Point, b: Point, n = 24): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return {
      x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
      y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
    };
  });
}

/** `count` tâm cách đều trong bề ngang [x0, x1] ở độ cao `y`. */
export function spread(count: number, x0: number, x1: number, y: number): Point[] {
  const slot = (x1 - x0) / count;
  return Array.from({ length: count }, (_, i) => ({ x: x0 + slot * i + slot / 2, y }));
}

/** Chạm rồi nhả mà ngón đi chưa tới ngần này (dp): coi là chạm, không bao giờ là thả. Ngón tay bé hay rung. */
export const TAP_SLOP = 24;
/** Chỗ thả phải gần đích hơn ngần này so với chỗ đứng ban đầu: bé phải thật sự kéo VỀ PHÍA đích (≥ 30% quãng đường). */
export const MIN_APPROACH = 0.7;

/**
 * Vùng bé thả vào khi kéo từ `home` rồi nhả ở `drop`, hoặc -1. Chạm tại chỗ hay nhích nhẹ không tính, kể cả khi
 * `home` đã nằm trong bán kính hút của đích (app không được trả lời thay bé).
 */
export function dropIndex(home: Point, drop: Point, zones: Point[], radius: number): number {
  if (Math.hypot(drop.x - home.x, drop.y - home.y) < TAP_SLOP) return -1;
  const z = snapIndex(drop, zones, radius);
  if (z < 0) return -1;
  const from = Math.hypot(zones[z].x - home.x, zones[z].y - home.y);
  return Math.hypot(zones[z].x - drop.x, zones[z].y - drop.y) <= from * MIN_APPROACH ? z : -1;
}

/** Index tâm gần điểm thả nhất trong bán kính, hoặc -1. */
export function snapIndex(drop: Point, zones: Point[], radius: number): number {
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
