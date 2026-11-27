import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState, Linking } from 'react-native';
import { bootId, elapsedMs } from '../../../modules/banhbao-device';
import { storage } from '../storage';
import { useSettings } from '../storage/settings';
import { sessionLimitActive, timeScale } from '../qa/runtime';
import { SessionTimer, type ClockSource, type SessionData, type SessionStateName } from './SessionTimer';

export { SessionTimer, WARNING_MS, MAX_ENDING_MS } from './SessionTimer';
export type { ClockSource, SessionData, SessionStateName } from './SessionTimer';

/**
 * Nguồn thời gian: wall clock JS + module native `banhbao-device` (Settings.Global.BOOT_COUNT và
 * SystemClock.elapsedRealtime). Nếu không có native (Jest/web) thì bootId/elapsed = undefined nên sau khi
 * khoá app KHÔNG tự mở khoá — chỉ phụ huynh mở được (an toàn).
 */
export const jsClock: ClockSource = {
  now: () => Date.now(),
  elapsed: () => undefined,
  bootId: () => undefined,
};

export const nativeClock: ClockSource = {
  now: () => Date.now(),
  elapsed: () => elapsedMs(),
  bootId: () => bootId(),
};

const KEY = 'session';
let timer: SessionTimer | undefined;

export function getSessionTimer(): SessionTimer {
  if (!timer) {
    const s = useSettings.getState();
    timer = new SessionTimer(
      nativeClock,
      { load: () => storage.getJson<SessionData>(KEY), save: (d) => storage.setJson(KEY, d) },
      s.sessionLimitMin,
      s.restMin,
    );
    useSettings.subscribe((st) => timer?.setSettings(st.sessionLimitMin, st.restMin));
  }
  return timer;
}

/** Chỉ ở bản dev hoặc bản E2E (EXPO_PUBLIC_E2E=1 lúc build, không dùng cho bản phát hành): deep link `banhbao://?sessionLimitMin=3` ghi đè giới hạn phiên (dùng cho Maestro). */
export async function applyDevLaunchArgs(): Promise<void> {
  if (!__DEV__ && process.env.EXPO_PUBLIC_E2E !== '1') return;
  const apply = (url: string | null | undefined) => {
    const m = url?.match(/[?&]sessionLimitMin=(\d+)/);
    if (m) getSessionTimer().setSettings(Number(m[1]), useSettings.getState().restMin);
  };
  // Link gửi SAU khi app đã chạy (Maestro openLink) tới qua sự kiện 'url', không qua getInitialURL.
  Linking.addEventListener('url', (e) => apply(e.url));
  apply(await Linking.getInitialURL());
}

/** Chạy đồng hồ 1 giây/lần, chỉ khi app ở foreground. Gắn một lần ở app-shell. */
export function useSessionClock(): void {
  useEffect(() => {
    const t = getSessionTimer();
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      if (AppState.currentState === 'active' && sessionLimitActive()) t.tick(Math.min(now - last, 5000) * timeScale());
      last = now;
    }, 1000);
    const sub = AppState.addEventListener('change', (s) => {
      last = Date.now();
      if (s === 'active') t.evaluateLock();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
}

export function useSession(): {
  state: SessionStateName;
  remainingMs: number;
  shouldWrapUp: boolean;
  unlock(): void;
  extend(min: number): void;
  start(): void;
  turnFinished(): void;
} {
  const t = getSessionTimer();
  const data = useSyncExternalStore(
    (cb) => t.subscribe(cb),
    () => t.snapshot,
  );
  return {
    state: data.state,
    remainingMs: Math.max(0, data.limitMs - data.usedMs),
    shouldWrapUp: data.state === 'ending',
    unlock: () => t.newSession(),
    extend: (m) => t.extend(m),
    start: () => t.start(),
    turnFinished: () => t.turnFinished(),
  };
}

export function useSessionState(): SessionStateName {
  const [s, setS] = useState(() => getSessionTimer().state);
  useEffect(() => getSessionTimer().subscribe((d) => setS(d.state)), []);
  return s;
}
