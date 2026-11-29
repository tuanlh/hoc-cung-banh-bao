// Android: remove() không release ExoPlayer/AudioTrack; player lỗi chỉ gửi {error} (không didJustFinish).
interface FakePlayer {
  volume: number;
  loop: boolean;
  duration: number;
  play: jest.Mock;
  pause: jest.Mock;
  seekTo: jest.Mock;
  remove: jest.Mock;
  release: jest.Mock;
  addListener: (e: string, cb: (s: unknown) => void) => { remove(): void };
  emit(s: unknown): void;
}
const created: FakePlayer[] = [];
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(),
  createAudioPlayer: jest.fn(() => {
    const listeners: ((s: unknown) => void)[] = [];
    const p: FakePlayer = {
      volume: 1,
      loop: false,
      duration: 1,
      play: jest.fn(),
      pause: jest.fn(),
      seekTo: jest.fn(),
      remove: jest.fn(),
      release: jest.fn(),
      addListener: (_e, cb) => {
        listeners.push(cb);
        return { remove: () => listeners.splice(listeners.indexOf(cb), 1) };
      },
      emit: (s) => [...listeners].forEach((l) => l(s)),
    };
    created.push(p);
    return p;
  }),
}));
jest.mock('../../../src/core/perf', () => ({ perfMark: () => {} }));

import { expoPlayerFactory, MAX_POOL } from '../../../src/core/audio/expoPlayer';
import { AudioManagerImpl } from '../../../src/core/audio/AudioManager';

const warm = (srcs: number[]) => expoPlayerFactory.warm?.(srcs);
const clear = (keep = new Set<number>()) => expoPlayerFactory.clear?.(keep);

beforeEach(() => {
  clear();
  created.length = 0;
});

test('clear(): release() mọi player đang rảnh, không chỉ remove()', () => {
  warm([11, 12, 13]);
  clear();
  expect(created).toHaveLength(3);
  created.forEach((p) => {
    expect(p.pause).toHaveBeenCalled();
    expect(p.release).toHaveBeenCalled();
  });
});

test('clear(): giữ nguồn trong keep', () => {
  warm([11, 12]);
  clear(new Set([11]));
  expect(created[0].release).not.toHaveBeenCalled();
  expect(created[1].release).toHaveBeenCalled();
});

test('clear(): player đang bận chỉ release khi phát xong, và không bị tái dùng', () => {
  warm([21]);
  const pl = expoPlayerFactory(21);
  pl.onEnd(() => {});
  pl.play();
  clear();
  expect(created[0].release).not.toHaveBeenCalled();
  pl.release();
  expect(created[0].release).toHaveBeenCalledTimes(1);
  expoPlayerFactory(21); // pool đã xoá: tạo player mới
  expect(created).toHaveLength(2);
});

test('player ngoài pool được release() sau khi phát', () => {
  const pl = expoPlayerFactory(99);
  pl.onEnd(() => {});
  pl.play();
  created[0].emit({ didJustFinish: true });
  pl.release();
  expect(created[0].release).toHaveBeenCalled();
  expect(created[0].remove).not.toHaveBeenCalled();
});

test('player trong pool được trả lại và tái dùng, không release', () => {
  warm([31]);
  const a = expoPlayerFactory(31);
  a.release();
  expoPlayerFactory(31);
  expect(created).toHaveLength(1);
  expect(created[0].release).not.toHaveBeenCalled();
});

test('warm() không vượt MAX_POOL', () => {
  warm(Array.from({ length: MAX_POOL + 5 }, (_, i) => 100 + i));
  expect(created).toHaveLength(MAX_POOL);
});

test('player lỗi: onEnd được gọi, bị loại khỏi pool và release', () => {
  warm([41]);
  const pl = expoPlayerFactory(41);
  const end = jest.fn();
  pl.onEnd(end);
  pl.play();
  created[0].emit({ error: 'AudioTrack init failed', playing: false });
  expect(end).toHaveBeenCalledTimes(1);
  pl.release();
  expect(created[0].release).toHaveBeenCalled();
  expoPlayerFactory(41); // không tái dùng player đã lỗi
  expect(created).toHaveLength(2);
});

test('player {error} không làm treo play(); clip kế tiếp vẫn chạy', async () => {
  const m = new AudioManagerImpl(expoPlayerFactory, (r) => r.length + 1000);
  let first = false;
  m.play('vi/intro').then(() => {
    first = true;
  });
  m.play('vi/prompt-xx');
  created[0].emit({ error: 'AudioTrack init failed', playing: false });
  await Promise.resolve();
  await Promise.resolve();
  expect(first).toBe(true);
  expect(created).toHaveLength(2);
  expect(created[1].play).toHaveBeenCalled();
  expect(m.isVoicePlaying).toBe(true);
});

test('fresh: không dùng player dựng sẵn đang chờ, tạo mới và release sau khi phát; pool giữ nguyên', () => {
  warm([51]);
  const pl = expoPlayerFactory(51, { fresh: true });
  expect(created).toHaveLength(2);
  pl.onEnd(() => {});
  pl.play();
  expect(created[1].play).toHaveBeenCalled();
  expect(created[0].play).not.toHaveBeenCalled();
  pl.release();
  expect(created[1].release).toHaveBeenCalled();
  expect(created[0].release).not.toHaveBeenCalled();
  expoPlayerFactory(51); // lần chạm thường vẫn dùng player trong pool
  expect(created).toHaveLength(2);
});

test('AudioManager: tuỳ chọn fresh đi tới trình phát kể cả khi clip phải chờ trong hàng đợi', () => {
  warm(['en/pig'.length + 1000]);
  const m = new AudioManagerImpl(expoPlayerFactory, (r) => r.length + 1000);
  m.play('vi/prompt-xx');
  m.play('en/pig', { fresh: true });
  created[1].emit({ didJustFinish: true });
  expect(created).toHaveLength(3);
  expect(created[2].play).toHaveBeenCalled();
  expect(created[0].play).not.toHaveBeenCalled();
});

describe('watchdog', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('không bao giờ playing (mất focus): nhả hàng đợi sau ~1,5 s', async () => {
    const m = new AudioManagerImpl(expoPlayerFactory, (r) => r.length + 1000);
    let first = false;
    m.play('vi/intro').then(() => {
      first = true;
    });
    m.play('vi/prompt-xx');
    await jest.advanceTimersByTimeAsync(1600);
    expect(first).toBe(true);
    expect(created).toHaveLength(2);
    expect(created[0].release).toHaveBeenCalled();
  });

  test('đang phát nhưng không bao giờ kết thúc: nhả sau độ dài clip + 1 s', async () => {
    const m = new AudioManagerImpl(expoPlayerFactory, (r) => r.length + 1000);
    let first = false;
    m.play('vi/intro').then(() => {
      first = true;
    });
    created[0].duration = 2;
    created[0].emit({ playing: true });
    await jest.advanceTimersByTimeAsync(2500);
    expect(first).toBe(false);
    await jest.advanceTimersByTimeAsync(700);
    expect(first).toBe(true);
  });
});
