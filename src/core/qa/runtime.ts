import { QA } from './flags';

/** Cấu hình QA đang hiệu lực (chỉ đổi qua deep link `banhbao://qa`). Mặc định = hành vi bản thường. */
export interface QaRuntime {
  anim: 'off' | 'fast' | 'real';
  time: number;
  hints: 'on' | 'off';
  /** Vòng bắt đầu (0-based), ghi nhận để engine dùng nếu hỗ trợ. */
  round: number;
  /** Chỉ QA: bài 3 game bắt đầu ở game có gameType này (không đổi tiến độ). */
  game?: string;
  /** Chỉ QA: 'off' = không cộng giờ chơi (không bị khoá 30 phút). Mặc định 'on' = hành vi thật. */
  limit: 'on' | 'off';
}

const DEFAULTS: QaRuntime = { anim: 'real', time: 1, hints: 'on', round: 0, limit: 'on' };
export const qaRuntime: QaRuntime = { ...DEFAULTS };

export function setQaRuntime(patch: Partial<QaRuntime>): void {
  if (!QA) return;
  Object.assign(qaRuntime, patch);
}

export function resetQaRuntime(): void {
  Object.assign(qaRuntime, DEFAULTS);
}

/** Hệ số tăng tốc đồng hồ gợi ý/hẹn giờ (1 = bình thường). */
export function timeScale(): number {
  return QA ? qaRuntime.time : 1;
}

/** Thời lượng đã chia cho timeScale. */
export function scaledMs(ms: number): number {
  return ms / timeScale();
}

/** Giới hạn giờ chơi có hiệu lực không. Bản phát hành (QA=false) luôn true. */
export function sessionLimitActive(): boolean {
  return !QA || qaRuntime.limit !== 'off';
}

export function hintsEnabled(): boolean {
  return !QA || qaRuntime.hints === 'on';
}
