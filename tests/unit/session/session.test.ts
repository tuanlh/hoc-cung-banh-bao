import {
  SessionTimer, type ClockSource, type SessionData, type SessionStore,
} from '../../../src/core/session-timer/SessionTimer';

function setup(opts: { limitMin?: number; restMin?: number | null; saved?: SessionData } = {}) {
  const clk = { wall: Date.parse('2026-01-01T10:00:00Z'), mono: 1_000_000 as number | undefined, boot: 'boot-1' as string | undefined };
  const clock: ClockSource = { now: () => clk.wall, elapsed: () => clk.mono, bootId: () => clk.boot };
  let saved = opts.saved;
  const store: SessionStore = { load: () => saved, save: (d) => (saved = d) };
  const make = () => new SessionTimer(clock, store, opts.limitMin ?? 30, opts.restMin ?? null);
  const advance = (ms: number) => {
    clk.wall += ms;
    if (clk.mono !== undefined) clk.mono += ms;
  };
  return { clk, make, advance, get saved() { return saved; } };
}

describe('SessionTimer', () => {
  it('active -> warning khi còn <= 2 phút -> ending khi hết giờ', () => {
    const s = setup({ limitMin: 3 });
    const t = s.make();
    t.start();
    expect(t.state).toBe('active');
    t.tick(59_000);
    expect(t.state).toBe('active');
    t.tick(1_000);
    expect(t.state).toBe('warning');
    t.tick(120_000);
    expect(t.state).toBe('ending');
    expect(t.shouldWrapUp).toBe(true);
  });

  it('ending: khoá khi lượt xong, hoặc tối đa 60 giây dù đang giữa lượt', () => {
    const s = setup({ limitMin: 1 });
    const t = s.make();
    t.start();
    t.tick(60_000);
    expect(t.state).toBe('ending');
    t.turnFinished();
    expect(t.state).toBe('locked');

    const s2 = setup({ limitMin: 1 });
    const t2 = s2.make();
    t2.start();
    t2.tick(60_000);
    for (let i = 0; i < 59; i++) t2.tick(1000);
    expect(t2.state).toBe('ending');
    t2.tick(1000);
    expect(t2.state).toBe('locked');
  });

  describe('hold: lượt không được cắt ngang (cuộc gọi cô giáo)', () => {
    const ending = () => {
      const s = setup({ limitMin: 1 });
      const t = s.make();
      t.start();
      const release = t.hold();
      t.tick(60_000);
      expect(t.state).toBe('ending');
      return { s, t, release };
    };

    it('đang giữ: quá 60 s và turnFinished không khoá, giờ vẫn cộng; nhả thì khoá ngay', () => {
      const { t, release } = ending();
      for (let i = 0; i < 300; i++) t.tick(1000);
      t.turnFinished();
      expect(t.state).toBe('ending');
      expect(t.snapshot.usedMs).toBe(360_000);
      release();
      expect(t.isLocked).toBe(true);
    });

    it('giữ lồng nhau; nhả hai lần cùng một lượt chỉ tính một', () => {
      const { t, release } = ending();
      const second = t.hold();
      release();
      release();
      expect(t.state).toBe('ending');
      second();
      expect(t.isLocked).toBe(true);
    });

    it('nhả khi chưa hết giờ không khoá; sau đó ân hạn 60 s hoạt động như cũ', () => {
      const s = setup({ limitMin: 1 });
      const t = s.make();
      t.start();
      t.hold()();
      expect(t.state).toBe('active');
      t.tick(60_000);
      t.tick(60_000);
      expect(t.isLocked).toBe(true);
    });

    it('phụ huynh cho chơi thêm trong lúc giữ: nhả không khoá', () => {
      const { t, release } = ending();
      t.extend(10);
      release();
      expect(t.state).toBe('active');
    });

    it('tắt app khi đã hết giờ (đang giữ): mở lại là khoá, không được thêm lượt', () => {
      const { s } = ending();
      expect(s.make().isLocked).toBe(true);
    });
  });

  it('khoá bền vững qua khởi động lại tiến trình (force-stop)', () => {
    const s = setup({ limitMin: 1 });
    const t = s.make();
    t.start();
    t.tick(60_000);
    t.turnFinished();
    const t2 = s.make();
    expect(t2.isLocked).toBe(true);
  });

  it('không cộng thời gian khi không tick (nền) và idle/locked bỏ qua tick', () => {
    const s = setup({ limitMin: 30 });
    const t = s.make();
    t.tick(10_000);
    expect(t.snapshot.usedMs).toBe(0);
    t.start();
    s.advance(10 * 60_000);
    expect(t.snapshot.usedMs).toBe(0);
  });

  describe('mở khoá tự động sau thời gian nghỉ', () => {
    const lockedSetup = () => {
      const s = setup({ limitMin: 1, restMin: 15 });
      const t = s.make();
      t.start();
      t.tick(60_000);
      t.turnFinished();
      return s;
    };

    it('cùng boot và đủ thời gian nghỉ -> mở khoá', () => {
      const s = lockedSetup();
      s.advance(15 * 60_000);
      expect(s.make().state).toBe('idle');
    });
    it('chưa đủ thời gian -> vẫn khoá', () => {
      const s = lockedSetup();
      s.advance(14 * 60_000);
      expect(s.make().isLocked).toBe(true);
    });
    it('đồng hồ bị chỉnh tiến nhưng đồng hồ đơn điệu chưa đủ -> vẫn khoá', () => {
      const s = lockedSetup();
      s.clk.wall += 60 * 60_000;
      s.clk.mono! += 5 * 60_000;
      expect(s.make().isLocked).toBe(true);
    });
    it('đồng hồ bị lùi -> vẫn khoá', () => {
      const s = lockedSetup();
      s.clk.wall -= 3600_000;
      expect(s.make().isLocked).toBe(true);
    });
    it('máy khởi động lại (khác boot) không xác định được thời gian -> giữ khoá', () => {
      const s = lockedSetup();
      s.advance(24 * 3600_000);
      s.clk.boot = 'boot-2';
      s.clk.mono = 5_000;
      expect(s.make().isLocked).toBe(true);
    });
    it('không biết bootId -> giữ khoá', () => {
      const s = lockedSetup();
      s.advance(24 * 3600_000);
      s.clk.boot = undefined;
      expect(s.make().isLocked).toBe(true);
    });
  });

  it('không đặt thời gian nghỉ: chỉ phụ huynh mở; newSession/extend hoạt động', () => {
    const s = setup({ limitMin: 1, restMin: null });
    const t = s.make();
    t.start();
    t.tick(60_000);
    t.turnFinished();
    s.advance(48 * 3600_000);
    t.evaluateLock();
    expect(t.isLocked).toBe(true);
    t.extend(5);
    expect(t.state).toBe('active');
    expect(t.remainingMs).toBe(5 * 60_000);
    t.tick(5 * 60_000);
    t.turnFinished();
    t.newSession();
    expect(t.state).toBe('idle');
    expect(t.snapshot.usedMs).toBe(0);
  });
});
