import { parseQaUrl, qaTargetIds } from '../../../src/core/qa/params';
import { random, setSeed } from '../../../src/core/random';
import { buildProgressFixture } from '../../../src/dev/qa/fixtures/progress';

declare const global: { __DEV__: boolean };

function loadQa(dev: boolean, e2e?: string) {
  const prevDev = global.__DEV__;
  const prevE2e = process.env.EXPO_PUBLIC_E2E;
  global.__DEV__ = dev;
  if (e2e === undefined) delete process.env.EXPO_PUBLIC_E2E;
  else process.env.EXPO_PUBLIC_E2E = e2e;
  let mods!: { flags: typeof import('../../../src/core/qa/flags'); events: typeof import('../../../src/core/qa/events'); rt: typeof import('../../../src/core/qa/runtime') };
  jest.isolateModules(() => {
    mods = {
      flags: require('../../../src/core/qa/flags'),
      events: require('../../../src/core/qa/events'),
      rt: require('../../../src/core/qa/runtime'),
    };
  });
  global.__DEV__ = prevDev;
  if (prevE2e === undefined) delete process.env.EXPO_PUBLIC_E2E;
  else process.env.EXPO_PUBLIC_E2E = prevE2e;
  return mods;
}

describe('QA flag', () => {
  it('bật khi __DEV__', () => expect(loadQa(true).flags.QA).toBe(true));
  it('bật khi EXPO_PUBLIC_E2E=1', () => expect(loadQa(false, '1').flags.QA).toBe(true));
  it('tắt ở bản thường', () => expect(loadQa(false).flags.QA).toBe(false));
});

describe('qaEvent', () => {
  it('in QA_EVT JSON khi QA bật', () => {
    const { events } = loadQa(true);
    const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    events.qaEvent('ready', { screen: 'lobby' });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]).toHaveLength(1); // một chuỗi duy nhất
    const line = spy.mock.calls[0][0] as string;
    expect(line.startsWith('QA_EVT ')).toBe(true);
    expect(JSON.parse(line.slice('QA_EVT '.length))).toMatchObject({ e: 'ready', screen: 'lobby' });
    spy.mockRestore();
  });
  it('no-op khi QA tắt', () => {
    const { events } = loadQa(false);
    const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    // qaEvent đọc __DEV__/E2E tại thời điểm gọi (để Metro gập hằng số): đặt lại ở bản thường khi gọi.
    const prevDev = global.__DEV__;
    const prevE2e = process.env.EXPO_PUBLIC_E2E;
    global.__DEV__ = false;
    delete process.env.EXPO_PUBLIC_E2E;
    events.qaEvent('ready');
    global.__DEV__ = prevDev;
    if (prevE2e !== undefined) process.env.EXPO_PUBLIC_E2E = prevE2e;
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('timeScale', () => {
  it('QA bật: chia thời gian theo time', () => {
    const { rt } = loadQa(true);
    expect(rt.scaledMs(1000)).toBe(1000);
    rt.setQaRuntime({ time: 10, hints: 'off' });
    expect(rt.timeScale()).toBe(10);
    expect(rt.scaledMs(5000)).toBe(500);
    expect(rt.hintsEnabled()).toBe(false);
  });
  it('QA tắt: luôn 1 và bỏ qua setQaRuntime', () => {
    const { rt } = loadQa(false);
    rt.setQaRuntime({ time: 10, hints: 'off' });
    expect(rt.timeScale()).toBe(1);
    expect(rt.hintsEnabled()).toBe(true);
  });
});

describe('limit (giới hạn giờ chơi)', () => {
  it('parse: mặc định on, limit=off -> off, giá trị lạ -> on', () => {
    expect(parseQaUrl('banhbao://qa?screen=lobby')?.limit).toBe('on');
    expect(parseQaUrl('banhbao://qa?screen=lobby&limit=off')?.limit).toBe('off');
    expect(parseQaUrl('banhbao://qa?screen=lobby&limit=xyz')?.limit).toBe('on');
    expect(parseQaUrl('banhbao://qa?screen=lobby&limit=')?.limit).toBe('on');
  });
  it('QA bật: limit=off tắt giới hạn, mặc định bật', () => {
    const { rt } = loadQa(true);
    expect(rt.sessionLimitActive()).toBe(true);
    rt.setQaRuntime({ limit: 'off' });
    expect(rt.sessionLimitActive()).toBe(false);
    rt.resetQaRuntime();
    expect(rt.sessionLimitActive()).toBe(true);
  });
  it('bản phát hành (QA=false): KHÔNG có đường tắt giới hạn', () => {
    const { rt } = loadQa(false);
    rt.setQaRuntime({ limit: 'off' });
    expect(rt.qaRuntime.limit).toBe('on');
    expect(rt.sessionLimitActive()).toBe(true);
  });
});

describe('random (mulberry32)', () => {
  afterEach(() => setSeed(null));
  it('cùng seed cho cùng dãy, nằm trong [0,1)', () => {
    setSeed(42);
    const a = Array.from({ length: 5 }, random);
    setSeed(42);
    const b = Array.from({ length: 5 }, random);
    expect(a).toEqual(b);
    a.forEach((x) => {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    });
  });
  it('seed khác cho dãy khác', () => {
    setSeed(1);
    const a = random();
    setSeed(2);
    expect(random()).not.toBe(a);
  });
  it('không seed: dùng Math.random', () => {
    setSeed(null);
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.123);
    expect(random()).toBe(0.123);
    spy.mockRestore();
  });
});

describe('parseQaUrl', () => {
  it('không phải deep link QA -> null', () => {
    expect(parseQaUrl(null)).toBeNull();
    expect(parseQaUrl('banhbao://?sessionLimitMin=3')).toBeNull();
    expect(parseQaUrl('https://qa?screen=lobby')).toBeNull();
  });
  it('banhbao://qa trần -> gallery với mặc định', () => {
    expect(parseQaUrl('banhbao://qa')).toEqual({
      screen: 'gallery', lesson: undefined, game: undefined, round: 0, seed: undefined, progress: undefined,
      anim: 'off', time: 1, hints: 'on', limit: 'on', tutorial: undefined, scenario: undefined, persist: false,
    });
  });
  it('đọc đủ tham số', () => {
    const l = parseQaUrl('banhbao://qa?screen=game&lesson=fruits-find&round=2&seed=7&progress=mid&anim=fast&time=10&hints=off&tutorial=skip&scenario=a%20b&persist=1');
    expect(l).toMatchObject({
      screen: 'game', lesson: 'fruits-find', round: 2, seed: 7, progress: 'mid', anim: 'fast', time: 10,
      hints: 'off', tutorial: 'skip', scenario: 'a b', persist: true,
    });
  });
  it('giá trị sai dùng mặc định; có game/lesson mà thiếu screen -> lesson', () => {
    const l = parseQaUrl('banhbao://qa?game=find-it&anim=zzz&time=-3&progress=x&round=abc');
    expect(l).toMatchObject({ screen: 'lesson', game: 'find-it', anim: 'off', time: 1, progress: undefined, round: 0 });
  });
});

describe('qaTargetIds', () => {
  it('đánh số mồi sai theo thứ tự', () => {
    expect(qaTargetIds([false, true, false])).toEqual(['target-wrong-1', 'target-correct', 'target-wrong-2']);
  });
});

describe('buildProgressFixture', () => {
  const lessons = ['a', 'b', 'c', 'd'].flatMap((t) => [1, 2].map((n) => ({ id: `${t}${n}`, topicId: t, gameType: 'find-it', reward: `r-${t}${n}` })));
  it('empty', () => expect(buildProgressFixture('empty', lessons).lessons).toEqual({}));
  it('mid: 1 chủ đề đầy + 1 bài dở', () => {
    const f = buildProgressFixture('mid', lessons);
    expect(Object.keys(f.lessons).sort()).toEqual(['a1', 'a2', 'b1']);
    expect(f.stickers).toEqual(['r-a1', 'r-a2']);
  });
  it('all-done', () => expect(Object.keys(buildProgressFixture('all-done', lessons).lessons)).toHaveLength(8));
  it('trophy-3: 3 chủ đề đầu', () => expect(Object.keys(buildProgressFixture('trophy-3', lessons).lessons)).toHaveLength(6));
});
