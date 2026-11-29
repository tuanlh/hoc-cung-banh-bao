import { perfMark } from '../perf';
import { qaEvent } from '../qa/events';

export type Channel = 'voice' | 'sfx' | 'music';

/** Trừu tượng hoá player để test được; bản thật dùng expo-audio (xem expoPlayer.ts). */
export interface Player {
  play(): void;
  stop(): void;
  setVolume(v: number): void;
  setLoop(l: boolean): void;
  onEnd(cb: () => void): void;
  /** Gọi cb khi player thực sự bắt đầu phát (tuỳ chọn; cho watchdog). */
  onPlaying?(cb: () => void): void;
  /** Độ dài clip (giây) nếu đã biết (tuỳ chọn; cho watchdog). */
  duration?(): number | undefined;
  release(): void;
}
export type PlayerFactory = ((source: number, opts?: { fresh?: boolean }) => Player) & {
  /** Dựng sẵn player cho các nguồn (giảm độ trễ chạm→âm). */
  warm?(sources: number[]): void;
  /** Giải phóng player dựng sẵn, trừ các nguồn trong `keep`. */
  clear?(keep: Set<number>): void;
};

export interface PlayOptions {
  channel?: Channel;
  interrupt?: boolean;
  /** QA: phát voice_start/voice_end (+ highlight_on/off đi kèm) cho clip giọng này. */
  track?: boolean;
  /** Chỉ kênh giọng: luôn tạo player mới, không lấy player dựng sẵn. */
  fresh?: boolean;
  /** Chỉ kênh sfx: âm lượng 0..1 (mặc định 1). */
  volume?: number;
}

interface QueuedVoice {
  ref: string;
  track?: boolean;
  fresh?: boolean;
  resolve: () => void;
}

export const DUCK_FACTOR = 0.35;
/** Chưa 'playing' sau chừng này ms thì coi như kẹt (mất audio focus, player lỗi...) và nhả hàng đợi. */
export const START_TIMEOUT_MS = 1500;
/** Trần thời gian một clip (độ dài clip + 1 s, tối đa chừng này). */
export const MAX_CLIP_MS = 12000;

/** Watchdog: gọi `onStuck` nếu clip không bắt đầu kịp hoặc phát quá lâu. Trả về hàm huỷ. */
function watchdog(player: Player, onStuck: () => void): () => void {
  let startT: ReturnType<typeof setTimeout> | undefined;
  let endT: ReturnType<typeof setTimeout> | undefined;
  let cancelled = false;
  const armEnd = () => {
    if (cancelled) return;
    if (endT) clearTimeout(endT);
    let dur: number | undefined;
    try {
      dur = player.duration?.();
    } catch {
      dur = undefined;
    }
    const ms = dur && dur > 0 ? Math.min((dur + 1) * 1000, MAX_CLIP_MS) : MAX_CLIP_MS;
    endT = setTimeout(onStuck, ms);
    (endT as { unref?: () => void }).unref?.();
  };
  if (player.onPlaying) {
    startT = setTimeout(onStuck, START_TIMEOUT_MS);
    (startT as { unref?: () => void }).unref?.();
    player.onPlaying(() => {
      if (cancelled || !startT) return;
      clearTimeout(startT);
      startT = undefined;
      armEnd();
    });
  } else {
    armEnd();
  }
  return () => {
    cancelled = true;
    if (startT) clearTimeout(startT);
    if (endT) clearTimeout(endT);
  };
}

export class AudioManagerImpl {
  private volumes = { music: 0.3, voice: 1 };
  private voiceQueue: QueuedVoice[] = [];
  private currentVoice?: { player: Player; done: () => void };
  private music?: { ref: string; player: Player };
  private musicSuspended = 0;
  private sfxPlayers = new Set<{ player: Player; done: () => void }>();
  private preloaded = new Set<string>();
  private kept = new Set<string>();

  constructor(
    private factory: PlayerFactory,
    private resolve: (ref: string) => number | undefined,
    private onMissing: (ref: string) => void = () => {},
  ) {}

  /** Dựng sẵn player cho `refs`. `keep`: giữ qua các lần unload (âm chạm dùng toàn app). */
  async preload(refs: string[], keep = false): Promise<void> {
    const sources: number[] = [];
    for (const r of refs) {
      this.preloaded.add(r);
      if (keep) this.kept.add(r);
      const s = this.resolve(r);
      if (s !== undefined) sources.push(s);
    }
    this.factory.warm?.([...new Set(sources)]);
  }

  /** Giải phóng bộ nhớ player dựng sẵn khi rời bài (trừ mục `keep`). */
  unload(): void {
    this.preloaded = new Set(this.kept);
    const keep = new Set<number>();
    for (const r of this.kept) {
      const s = this.resolve(r);
      if (s !== undefined) keep.add(s);
    }
    this.factory.clear?.(keep);
  }

  /** Phát; promise hoàn tất khi phát xong (hoặc bị ngắt / thiếu asset). */
  play(ref: string, opts: PlayOptions = {}): Promise<void> {
    const channel = opts.channel ?? 'voice';
    perfMark('audio-play', `${channel}:${ref}`);
    if (channel === 'music') return this.playMusic(ref);
    if (channel === 'sfx') return this.playSfx(ref, opts.volume);
    return this.playVoice(ref, !!opts.interrupt, !!opts.track, !!opts.fresh);
  }

  private src(ref: string): number | undefined {
    const s = this.resolve(ref);
    if (s === undefined) this.onMissing(ref);
    return s;
  }

  private playVoice(ref: string, interrupt: boolean, track = false, fresh = false): Promise<void> {
    return new Promise((resolve) => {
      if (interrupt) this.stopVoice();
      this.voiceQueue.push({ ref, resolve, track, fresh });
      if (!this.currentVoice) this.nextVoice();
    });
  }

  private nextVoice(): void {
    const item = this.voiceQueue.shift();
    if (!item) {
      this.currentVoice = undefined;
      this.applyDucking();
      return;
    }
    const source = this.src(item.ref);
    if (source === undefined) {
      item.resolve();
      return this.nextVoice();
    }
    let player: Player;
    try {
      player = this.factory(source, item.fresh ? { fresh: true } : undefined);
    } catch {
      // file hỏng/không giải mã được: bỏ qua clip, không crash (T076)
      this.onMissing(item.ref);
      item.resolve();
      return this.nextVoice();
    }
    let finished = false;
    let started = false;
    let cancelDog = () => {};
    const done = () => {
      if (finished) return;
      finished = true;
      cancelDog();
      if (item.track && started) {
        qaEvent('voice_end', { ref: item.ref });
        qaEvent('highlight_off', { src: 'voice', ref: item.ref });
      }
      try {
        player.release();
      } catch {
        // đã giải phóng
      }
      item.resolve();
      if (this.currentVoice?.player === player) this.currentVoice = undefined;
      if (!this.currentVoice) this.nextVoice();
    };
    this.currentVoice = { player, done };
    try {
      player.setVolume(this.volumes.voice);
      player.onEnd(done);
      cancelDog = watchdog(player, done);
      this.applyDucking();
      player.play();
      if (item.track) {
        started = true;
        // "highlight" ở đây = nhấn mạnh vật đang được đọc (sayItem); phát liền kề voice_start để R9 kiểm.
        qaEvent('voice_start', { ref: item.ref });
        qaEvent('highlight_on', { src: 'voice', ref: item.ref });
      }
    } catch {
      this.onMissing(item.ref);
      done();
    }
  }

  /** Dừng giọng đang phát và xoá hàng đợi giọng (không đụng nhạc nền/sfx). */
  stopVoice(): void {
    const queued = this.voiceQueue.splice(0);
    queued.forEach((q) => q.resolve());
    const cur = this.currentVoice;
    if (cur) {
      cur.player.stop();
      this.currentVoice = undefined;
      cur.done();
    }
  }

  private playSfx(ref: string, volume = 1): Promise<void> {
    return new Promise((resolve) => {
      const source = this.src(ref);
      if (source === undefined) return resolve();
      let player: Player;
      try {
        player = this.factory(source);
      } catch {
        this.onMissing(ref);
        return resolve();
      }
      let cancelDog = () => {};
      let finished = false;
      const entry = {
        player,
        done: () => {
          if (finished) return;
          finished = true;
          cancelDog();
          try {
            player.release();
          } catch {
            // đã giải phóng
          }
          this.sfxPlayers.delete(entry);
          resolve();
        },
      };
      this.sfxPlayers.add(entry);
      try {
        player.setVolume(Math.max(0, Math.min(1, volume)));
        player.onEnd(entry.done);
        cancelDog = watchdog(player, entry.done);
        player.play();
      } catch {
        this.onMissing(ref);
        entry.done();
      }
    });
  }

  private playMusic(ref: string): Promise<void> {
    if (this.music?.ref === ref) return Promise.resolve();
    this.stopMusic();
    const source = this.src(ref);
    if (source === undefined) return Promise.resolve();
    try {
      const player = this.factory(source);
      this.music = { ref, player };
      player.setLoop(true);
      this.applyDucking();
      player.play();
    } catch {
      this.onMissing(ref);
      this.stopMusic();
    }
    return Promise.resolve();
  }

  stopMusic(): void {
    this.music?.player.stop();
    this.music?.player.release();
    this.music = undefined;
  }

  stopAll(): void {
    this.stopVoice();
    [...this.sfxPlayers].forEach((s) => {
      s.player.stop();
      s.done();
    });
    this.stopMusic();
  }

  get isVoicePlaying(): boolean {
    return !!this.currentVoice;
  }

  setVolumes(v: Partial<{ music: number; voice: number }>): void {
    this.volumes = { ...this.volumes, ...v };
    this.currentVoice?.player.setVolume(this.volumes.voice);
    this.applyDucking();
  }

  /** Nhạc nền tự giảm khi có giọng nói. */
  private applyDucking(): void {
    const gain = this.musicSuspended > 0 ? 0 : this.currentVoice ? DUCK_FACTOR : 1;
    this.music?.player.setVolume(this.volumes.music * gain);
  }

  /** Tắt tiếng nhạc nền (vd khi video phát); đếm lồng nhau, gọi resumeMusic() tương ứng để khôi phục. */
  suspendMusic(): void {
    this.musicSuspended++;
    this.applyDucking();
  }

  resumeMusic(): void {
    this.musicSuspended = Math.max(0, this.musicSuspended - 1);
    this.applyDucking();
  }
}
