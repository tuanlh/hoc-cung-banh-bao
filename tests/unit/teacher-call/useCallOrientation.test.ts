import { createOrientationController, PORTRAIT_TIMEOUT_MS, type OrientationDeps } from '../../../src/features/teacher-call/hooks/orientationController';

function mk(over: Partial<OrientationDeps> = {}) {
  const calls: string[] = [];
  let listener: (() => void) | undefined;
  let portrait = false;
  const d: OrientationDeps = {
    lockPortrait: async () => { calls.push('lockPortrait'); },
    lockLandscape: async () => { calls.push('lockLandscape'); },
    isPortrait: async () => portrait,
    onOrientationChange: (cb) => { listener = cb; return () => { calls.push('unlisten'); }; },
    applyImmersive: async () => { calls.push('immersive'); },
    keepAwake: (on) => { calls.push(`awake:${on}`); },
    fade: async (b) => { calls.push(`fade:${b}`); },
    log: (m) => { calls.push(`log:${m.slice(0, 20)}`); },
    ...over,
  };
  return { d, calls, rotate: () => { portrait = true; listener?.(); } };
}

const tick = () => new Promise((r) => setImmediate(r));

describe('orientationController', () => {
  afterEach(() => jest.useRealTimers());

  it('enter: thứ tự mờ đen → khoá dọc → immersive+awake → mờ vào', async () => {
    const { d, calls, rotate } = mk();
    const c = createOrientationController(d);
    const p = c.enterPortrait();
    await tick();
    rotate();
    expect(await p).toBe('ok');
    expect(calls.filter((x) => !x.startsWith('log') && x !== 'unlisten')).toEqual(['fade:true', 'lockPortrait', 'immersive', 'awake:true', 'fade:false']);
  });

  it('enter: quá 1,5 s không dọc → fallback, không treo', async () => {
    jest.useFakeTimers();
    const { d } = mk();
    const c = createOrientationController(d);
    const p = c.enterPortrait();
    await jest.advanceTimersByTimeAsync(PORTRAIT_TIMEOUT_MS + 10);
    expect(await p).toBe('fallback');
    expect(c.inPortraitMode).toBe(true);
  });

  it('enter: lockAsync reject → fallback', async () => {
    const { d } = mk({ lockPortrait: async () => { throw new Error('x'); } });
    const c = createOrientationController(d);
    expect(await c.enterPortrait()).toBe('fallback');
    expect(c.inPortraitMode).toBe(true);
  });

  it('restore: khoá ngang, immersive, tắt awake; idempotent', async () => {
    const { d, calls, rotate } = mk();
    const c = createOrientationController(d);
    const p = c.enterPortrait();
    await tick();
    rotate();
    await p;
    calls.length = 0;
    await c.restoreLandscape();
    expect(calls).toEqual(['fade:true', 'lockLandscape', 'immersive', 'awake:false', 'fade:false']);
    calls.length = 0;
    await c.restoreLandscape();
    expect(calls).toEqual([]);
    expect(c.inPortraitMode).toBe(false);
  });

  it('restore: thử lại 1 lần khi lỗi; vẫn không ném', async () => {
    let n = 0;
    const { d, calls } = mk({ lockLandscape: async () => { n++; throw new Error('fail'); } });
    const c = createOrientationController(d);
    jest.useFakeTimers();
    const p = c.enterPortrait();
    await jest.advanceTimersByTimeAsync(PORTRAIT_TIMEOUT_MS + 10);
    await p;
    await expect(c.restoreLandscape()).resolves.toBeUndefined();
    expect(n).toBe(2);
    expect(calls).toContain('awake:false');
    expect(c.inPortraitMode).toBe(false);
  });

  it('restore khi chưa từng vào dọc: không làm gì', async () => {
    const { d, calls } = mk();
    await createOrientationController(d).restoreLandscape();
    expect(calls).toEqual([]);
  });
});
