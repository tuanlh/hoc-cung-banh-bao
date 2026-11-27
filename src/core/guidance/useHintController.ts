import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { qaEvent } from '../qa/events';
import { hintsEnabled, scaledMs } from '../qa/runtime';

export type HintLevel = 'prompt' | 'flash' | 'point';

export const HINT_TIMES = { prompt: 5000, point: 8000 } as const;
export const WRONGS_FOR_POINT = 2;

/**
 * Máy trạng thái gợi ý theo thời gian chờ (thuần logic, test được bằng fake timers).
 * 5s prompt - 8s point (hết: không gọi hỏi, không tự làm hộ); mỗi lần sai flash; 2 lần sai liên tiếp point.
 * Giới hạn "giọng nhắc một lần mỗi màn chơi" do GameHost giữ.
 */
export class HintMachine {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private wrongs = 0;
  private paused = false;
  private disposed = false;

  constructor(private onLevel: (level: HintLevel) => void) {
    this.schedule();
  }

  private clear() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  private schedule() {
    this.clear();
    if (this.paused || this.disposed) return;
    // QA: chỉ các mốc theo giờ (5s/8s) mới phát hint_level{level 1..2}; flash/point do chạm sai thì không.
    const at = (ms: number, level: HintLevel, n: number) =>
      this.timers.push(
        setTimeout(() => {
          if (this.paused || this.disposed) return;
          qaEvent('hint_level', { level: n, name: level });
          this.onLevel(level);
        }, scaledMs(ms)),
      );
    at(HINT_TIMES.prompt, 'prompt', 1);
    at(HINT_TIMES.point, 'point', 2);
  }

  /** Bé vừa tương tác: reset đồng hồ (không xoá số lần sai). */
  reportInteraction() {
    this.schedule();
  }

  reportWrong() {
    this.wrongs += 1;
    this.schedule();
    this.onLevel('flash');
    if (this.wrongs >= WRONGS_FOR_POINT) this.onLevel('point');
  }

  /** Lượt mới / trả lời đúng: xoá mọi trạng thái. */
  reset() {
    this.wrongs = 0;
    this.schedule();
  }

  pause() {
    this.paused = true;
    this.clear();
  }

  resume() {
    this.paused = false;
    this.schedule();
  }

  dispose() {
    this.disposed = true;
    this.clear();
  }

  get wrongCount() {
    return this.wrongs;
  }
}

/** Hook: tạo HintMachine, tạm dừng khi app xuống nền. */
export function useHintController({ onLevel, enabled = true }: { onLevel(level: HintLevel): void; enabled?: boolean }) {
  const cb = useRef(onLevel);
  cb.current = onLevel;
  const machine = useMemo(() => (enabled && hintsEnabled() ? new HintMachine((l) => cb.current(l)) : undefined), [enabled]);

  useEffect(() => {
    if (!machine) return;
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? machine.resume() : machine.pause()));
    return () => {
      sub.remove();
      machine.dispose();
    };
  }, [machine]);

  return useMemo(
    () => ({
      reportInteraction: () => machine?.reportInteraction(),
      reportWrong: () => machine?.reportWrong(),
      reset: () => machine?.reset(),
    }),
    [machine],
  );
}
