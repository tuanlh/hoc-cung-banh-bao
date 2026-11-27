import { AudioManagerImpl, DUCK_FACTOR, type Player } from '../../../src/core/audio/AudioManager';

type TP = Player & { vol: number; ended: () => void; played: boolean; stopped: boolean };

function setup() {
  const players: TP[] = [];
  const factory = () => {
    let end = () => {};
    const p: TP = {
      vol: -1,
      played: false,
      stopped: false,
      play() {
        p.played = true;
      },
      stop() {
        p.stopped = true;
      },
      setVolume(v: number) {
        p.vol = v;
      },
      setLoop() {},
      release() {},
      onEnd(cb: () => void) {
        end = cb;
      },
      ended: () => end(),
    };
    players.push(p);
    return p;
  };
  const missing: string[] = [];
  const m = new AudioManagerImpl(
    factory,
    (ref) => (ref.startsWith('x/') ? undefined : ref.length),
    (r) => missing.push(r),
  );
  return { m, players, missing };
}

describe('AudioManager', () => {
  it('voice không chồng: bản thứ hai chờ bản đầu kết thúc', async () => {
    const { m, players } = setup();
    const a = m.play('vi/aa');
    const b = m.play('vi/bbb');
    expect(players).toHaveLength(1);
    players[0].ended();
    await a;
    expect(players).toHaveLength(2);
    players[1].ended();
    await b;
    expect(m.isVoicePlaying).toBe(false);
  });

  it('interrupt ngắt voice hiện tại và xoá hàng đợi', async () => {
    const { m, players } = setup();
    const a = m.play('vi/aa');
    m.play('vi/bb');
    const c = m.play('vi/cccc', { interrupt: true });
    await a;
    expect(players[0].stopped).toBe(true);
    expect(players).toHaveLength(2);
    expect(players[1].played).toBe(true);
    players[1].ended();
    await c;
  });

  it('nhạc nền giảm âm khi có giọng nói và trở lại sau đó', async () => {
    const { m, players } = setup();
    m.setVolumes({ music: 0.5 });
    await m.play('music/garden', { channel: 'music' });
    const music = players[0];
    expect(music.vol).toBeCloseTo(0.5);
    const v = m.play('vi/hello');
    expect(music.vol).toBeCloseTo(0.5 * DUCK_FACTOR);
    players[1].ended();
    await v;
    expect(music.vol).toBeCloseTo(0.5);
  });

  it('suspendMusic tắt tiếng nhạc nền, resumeMusic khôi phục (đếm lồng nhau)', async () => {
    const { m, players } = setup();
    m.setVolumes({ music: 0.5 });
    await m.play('music/garden', { channel: 'music' });
    const music = players[0];
    m.suspendMusic();
    m.suspendMusic();
    expect(music.vol).toBe(0);
    m.resumeMusic();
    expect(music.vol).toBe(0);
    m.resumeMusic();
    expect(music.vol).toBeCloseTo(0.5);
  });

  it('asset thiếu: không crash, promise vẫn resolve', async () => {
    const { m, missing } = setup();
    await expect(m.play('x/none')).resolves.toBeUndefined();
    expect(missing).toEqual(['x/none']);
  });

  it('sfx phát chồng được với voice', () => {
    const { m, players } = setup();
    m.play('vi/hello');
    m.play('sfx/pop', { channel: 'sfx' });
    expect(players.every((p) => p.played)).toBe(true);
  });

  it('stopAll dừng tất cả', () => {
    const { m, players } = setup();
    m.play('vi/hello');
    m.play('music/a', { channel: 'music' });
    m.stopAll();
    expect(players.every((p) => p.stopped)).toBe(true);
  });
  it('factory/play ném lỗi (file hỏng) -> bỏ qua clip, không crash, voice kế tiếp vẫn phát', async () => {
    const missing: string[] = [];
    let n = 0;
    const m = new AudioManagerImpl(
      () => {
        if (n++ === 0) throw new Error('decode');
        return { play() {}, stop() {}, setVolume() {}, setLoop() {}, onEnd() {}, release() {} } as Player;
      },
      () => 1,
      (r) => missing.push(r),
    );
    await expect(m.play('vi/bad')).resolves.toBeUndefined();
    expect(missing).toEqual(['vi/bad']);
    m.play('vi/ok');
    expect(m.isVoicePlaying).toBe(true);
  });
  it('preload dựng sẵn player (bỏ trùng, bỏ ref thiếu); unload giải phóng trừ mục keep', async () => {
    const warmed: number[][] = [];
    const cleared: number[][] = [];
    const factory = Object.assign(
      () => ({ play() {}, stop() {}, setVolume() {}, setLoop() {}, onEnd() {}, release() {} }) as Player,
      {
        warm: (s: number[]) => warmed.push(s),
        clear: (k: Set<number>) => cleared.push([...k]),
      },
    );
    const m = new AudioManagerImpl(factory, (ref) => (ref.startsWith('x/') ? undefined : ref.length));
    await m.preload(['sfx/tap'], true);
    await m.preload(['vi/a', 'vi/a', 'x/missing', 'en/bb']);
    expect(warmed).toEqual([[7], [4, 5]]);
    m.unload();
    expect(cleared).toEqual([[7]]);
  });
});
