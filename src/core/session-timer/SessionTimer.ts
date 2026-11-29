export type SessionStateName = 'idle' | 'active' | 'warning' | 'ending' | 'locked';

export interface SessionData {
  schemaVersion: 1;
  state: SessionStateName;
  /** Chỉ cộng khi app ở foreground. */
  usedMs: number;
  limitMs: number;
  startedAt?: string;
  /** Thời gian đã ở trạng thái ending (để ép khoá <= 60s). */
  endingMs: number;
  lockedAt?: string;
  unlockAt?: string;
  lockedBootId?: string;
  lockedElapsedMs?: number;
}

/** Nguồn thời gian; bản thật lấy BOOT_COUNT + SystemClock.elapsedRealtime qua module native. */
export interface ClockSource {
  /** Wall clock (ms epoch). */
  now(): number;
  /** Đồng hồ đơn điệu từ lúc boot (ms), undefined nếu không có. */
  elapsed(): number | undefined;
  /** Định danh lần boot, undefined nếu không biết. */
  bootId(): string | undefined;
}

export interface SessionStore {
  load(): SessionData | undefined;
  save(d: SessionData): void;
}

export const WARNING_MS = 2 * 60 * 1000;
export const MAX_ENDING_MS = 60 * 1000;

export const defaultSession = (limitMin: number): SessionData => ({
  schemaVersion: 1,
  state: 'idle',
  usedMs: 0,
  limitMs: limitMin * 60_000,
  endingMs: 0,
});

type Listener = (d: SessionData) => void;

export class SessionTimer {
  private data: SessionData;
  private listeners = new Set<Listener>();
  /** Số lượt đang giữ (cuộc gọi cô giáo); chỉ nằm trong bộ nhớ. */
  private holds = 0;

  constructor(
    private clock: ClockSource,
    private store: SessionStore,
    private limitMin: number,
    private restMin: number | null = null,
  ) {
    this.data = store.load() ?? defaultSession(limitMin);
    // Giới hạn mới (cài đặt/launch arg) áp dụng cho phiên chưa khoá.
    if (this.data.state !== 'locked') this.data.limitMs = limitMin * 60_000;
    // Tắt app lúc đã hết giờ (vd giữa cuộc gọi đang được giữ): mở lại là khoá, không được thêm lượt nữa.
    if (this.data.state === 'ending') this.lock();
    this.evaluateLock();
  }

  get snapshot(): SessionData {
    return this.data;
  }
  get state(): SessionStateName {
    return this.data.state;
  }
  get remainingMs(): number {
    return Math.max(0, this.data.limitMs - this.data.usedMs);
  }
  /** Game nên kết thúc ở vòng hiện tại. */
  get shouldWrapUp(): boolean {
    return this.data.state === 'ending';
  }
  get isLocked(): boolean {
    return this.data.state === 'locked';
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private commit(patch: Partial<SessionData>) {
    this.data = { ...this.data, ...patch };
    this.store.save(this.data);
    this.listeners.forEach((l) => l(this.data));
  }

  setSettings(limitMin: number, restMin: number | null) {
    this.limitMin = limitMin;
    this.restMin = restMin;
    if (this.data.state !== 'locked') this.commit({ limitMs: limitMin * 60_000 });
  }

  start() {
    if (this.data.state === 'idle') {
      this.commit({ state: 'active', startedAt: new Date(this.clock.now()).toISOString(), usedMs: 0, endingMs: 0 });
    }
  }

  /** Gọi mỗi giây KHI app ở foreground. */
  tick(deltaMs: number) {
    const s = this.data.state;
    if (s === 'idle' || s === 'locked') return;
    if (s === 'ending') {
      // Đang giữ: vẫn tính giờ nhưng chưa đếm tới mốc khoá.
      if (this.holds > 0) return this.commit({ usedMs: this.data.usedMs + deltaMs });
      const endingMs = this.data.endingMs + deltaMs;
      if (endingMs >= MAX_ENDING_MS) return this.lock();
      return this.commit({ endingMs, usedMs: this.data.usedMs + deltaMs });
    }
    const usedMs = this.data.usedMs + deltaMs;
    const remaining = this.data.limitMs - usedMs;
    if (remaining <= 0) return this.commit({ usedMs, state: 'ending', endingMs: 0 });
    if (remaining <= WARNING_MS && s === 'active') return this.commit({ usedMs, state: 'warning' });
    this.commit({ usedMs });
  }

  /** Game báo lượt hiện tại đã xong: nếu đang ending thì khoá ngay. */
  turnFinished() {
    if (this.data.state === 'ending' && this.holds === 0) this.lock();
  }

  /**
   * Hoãn khoá cho lượt không được cắt ngang (cuộc gọi cô giáo): hết giờ giữa chừng thì chạy hết rồi mới khoá.
   * Trả về hàm nhả (gọi nhiều lần vẫn chỉ tính một); nhả lượt cuối khi phiên đã hết giờ -> khoá ngay.
   */
  hold(): () => void {
    this.holds += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.holds -= 1;
      this.turnFinished();
    };
  }

  private lock() {
    this.commit({
      state: 'locked',
      lockedAt: new Date(this.clock.now()).toISOString(),
      unlockAt: this.restMin ? new Date(this.clock.now() + this.restMin * 60_000).toISOString() : undefined,
      lockedBootId: this.clock.bootId(),
      lockedElapsedMs: this.clock.elapsed(),
    });
  }

  /**
   * Gọi khi app khởi động / quay lại foreground. Khoá chỉ tự mở khi CHẮC CHẮN đã qua thời gian nghỉ:
   * - đồng hồ bị lùi (now < lockedAt) -> vẫn khoá;
   * - cùng boot: cả đồng hồ đơn điệu lẫn wall clock đều phải qua restMin;
   * - khác boot hoặc không xác định -> giữ khoá cho tới khi phụ huynh mở.
   */
  evaluateLock() {
    const d = this.data;
    if (d.state !== 'locked') return;
    if (!d.unlockAt || !d.lockedAt) return;
    const now = this.clock.now();
    if (now < Date.parse(d.lockedAt)) return;
    if (now < Date.parse(d.unlockAt)) return;
    const boot = this.clock.bootId();
    const elapsed = this.clock.elapsed();
    if (!boot || boot !== d.lockedBootId || elapsed === undefined || d.lockedElapsedMs === undefined) return;
    const restMs = Date.parse(d.unlockAt) - Date.parse(d.lockedAt);
    if (elapsed - d.lockedElapsedMs >= restMs) this.newSession();
  }

  /** Phụ huynh mở khoá / phiên mới: đặt lại bộ đếm. */
  newSession() {
    this.commit({
      state: 'idle', usedMs: 0, endingMs: 0, startedAt: undefined,
      lockedAt: undefined, unlockAt: undefined, lockedBootId: undefined, lockedElapsedMs: undefined,
      limitMs: this.limitMin * 60_000,
    });
  }

  /** Cho chơi thêm `min` phút: thoát ending/locked về active. */
  extend(min: number) {
    this.commit({
      state: 'active',
      limitMs: this.data.usedMs + min * 60_000,
      endingMs: 0,
      lockedAt: undefined, unlockAt: undefined, lockedBootId: undefined, lockedElapsedMs: undefined,
    });
  }
}
