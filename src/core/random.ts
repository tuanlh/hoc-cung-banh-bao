/**
 * RNG dùng chung cho `src/`. Mặc định = Math.random (bản thường không đổi hành vi);
 * khi gọi setSeed(n) (chỉ QA/test) chuyển sang mulberry32 có seed để chạy lặp lại được.
 */
let state: number | null = null;

export function setSeed(seed: number | null): void {
  state = seed === null ? null : seed >>> 0;
}

export function random(): number {
  if (state === null) return Math.random();
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
