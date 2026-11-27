import type { CallOutcome } from './state';

/** Máy trạng thái cuộc gọi (data-model.md). Hàm thuần; hiệu ứng phụ nằm ở features/teacher-call. */
export type CallPhase = 'idle' | 'incoming' | 'rotatingIn' | 'playing' | 'wrapUp' | 'endScreen' | 'rotatingOut' | 'ended';

export interface CallMachineState {
  phase: CallPhase;
  /** Kết quả dự kiến, chốt khi vào `ended`. */
  outcome?: CallOutcome;
  /** Thời lượng màn "cuộc gọi đã kết thúc" (ms). */
  endScreenMs?: number;
  /** Đã từng vào chế độ dọc (cần xoay lại ngang). */
  rotated: boolean;
}

export type CallEvent =
  | { type: 'START' }
  | { type: 'ACCEPT' }
  | { type: 'INCOMING_TIMEOUT' }
  | { type: 'ROTATED_IN' }
  | { type: 'GOODBYE' }
  | { type: 'VIDEO_ENDED' }
  | { type: 'END_TAP' }
  | { type: 'BACKGROUND_TIMEOUT' }
  | { type: 'ERROR' }
  | { type: 'END_SCREEN_DONE' }
  | { type: 'ROTATED_OUT' };

export const END_SCREEN_NATURAL_MS = 2000;
export const END_SCREEN_TAP_MS = 1000;
export const INCOMING_TIMEOUT_MS = 10_000;
export const BACKGROUND_RESUME_MS = 30_000;

export const initialCallState: CallMachineState = { phase: 'idle', rotated: false };

export function callReducer(s: CallMachineState, e: CallEvent): CallMachineState {
  const live = s.phase === 'playing' || s.phase === 'wrapUp';
  switch (e.type) {
    case 'START':
      return s.phase === 'idle' ? { ...s, phase: 'incoming' } : s;
    case 'ACCEPT':
      return s.phase === 'incoming' ? { ...s, phase: 'rotatingIn', rotated: true } : s;
    case 'INCOMING_TIMEOUT':
      return s.phase === 'incoming' ? { ...s, phase: 'ended', outcome: 'skipped' } : s;
    case 'ROTATED_IN':
      return s.phase === 'rotatingIn' ? { ...s, phase: 'playing' } : s;
    case 'GOODBYE':
      return s.phase === 'playing' ? { ...s, phase: 'wrapUp' } : s;
    case 'VIDEO_ENDED':
      return live ? { ...s, phase: 'endScreen', outcome: 'completed', endScreenMs: END_SCREEN_NATURAL_MS } : s;
    case 'END_TAP':
      return live ? { ...s, phase: 'endScreen', outcome: 'aborted', endScreenMs: END_SCREEN_TAP_MS } : s;
    case 'BACKGROUND_TIMEOUT':
      return live ? { ...s, phase: 'rotatingOut', outcome: 'aborted' } : s;
    case 'ERROR':
      if (s.phase === 'incoming') return { ...s, phase: 'ended', outcome: 'failed' };
      if (s.phase === 'rotatingIn' || live) return { ...s, phase: 'rotatingOut', outcome: 'failed' };
      return s;
    case 'END_SCREEN_DONE':
      return s.phase === 'endScreen' ? { ...s, phase: 'rotatingOut' } : s;
    case 'ROTATED_OUT':
      return s.phase === 'rotatingOut' ? { ...s, phase: 'ended' } : s;
    default:
      return s;
  }
}
