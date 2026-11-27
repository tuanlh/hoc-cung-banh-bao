/** Đo hiệu năng trên thiết bị thật (T023/T074). Bật PERF_LOG = true khi cần đo; mặc định tắt. */
export const PERF_LOG = false;

declare const performance: { now(): number };

export function perfMark(tag: string, extra?: string): void {
  if (!PERF_LOG) return;
  console.log(`[perf] ${tag} t=${performance.now().toFixed(1)}${extra ? ' ' + extra : ''}`);
}
