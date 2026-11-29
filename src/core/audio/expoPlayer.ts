import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import type { Player, PlayerFactory } from './AudioManager';
import { perfMark } from '../perf';

interface PoolEntry {
  src: number;
  p: AudioPlayer;
  busy: boolean;
  played: boolean;
  /** Player đã lỗi hoặc bị clear() khi đang bận: không tái dùng, release khi trả về. */
  dead: boolean;
}

/** Số player dựng sẵn tối đa (mỗi player giữ một ExoPlayer/AudioTrack trên Android). */
export const MAX_POOL = 12;

/** Player dựng sẵn (preload) theo nguồn: tránh khởi tạo ExoPlayer + nạp file ngay lúc bé chạm. */
const pool = new Map<number, PoolEntry>();

/** Android: remove() chỉ gỡ khỏi map, phải release() mới giải phóng ExoPlayer/AudioTrack. */
function destroy(p: AudioPlayer): void {
  try {
    p.pause();
  } catch {
    // đã giải phóng
  }
  try {
    p.release();
  } catch {
    // đã giải phóng
  }
}

function wrap(p: AudioPlayer, entry?: PoolEntry): Player {
  let sub: { remove(): void } | undefined;
  let playingSub: { remove(): void } | undefined;
  return {
    play: () => {
      perfMark('play-call', entry ? 'pool' : 'new');
      const t = p.addListener('playbackStatusUpdate', (s: { playing?: boolean }) => {
        if (s.playing) {
          perfMark('play-started', entry ? 'pool' : 'new');
          t.remove();
        }
      });
      if (entry?.played) p.seekTo(0); // player dùng lại: về đầu clip
      if (entry) entry.played = true;
      p.play();
    },
    stop: () => {
      p.pause();
    },
    setVolume: (v) => {
      p.volume = v;
    },
    setLoop: (l) => {
      p.loop = l;
    },
    onEnd: (cb) => {
      // Player lỗi (vd AudioTrack init failed) chỉ gửi {error}, không có didJustFinish: coi như kết thúc.
      sub = p.addListener('playbackStatusUpdate', (s: { didJustFinish?: boolean; error?: unknown }) => {
        if (s.error && entry) entry.dead = true;
        if (s.didJustFinish || s.error) cb();
      });
    },
    onPlaying: (cb) => {
      playingSub = p.addListener('playbackStatusUpdate', (s: { playing?: boolean }) => {
        if (s.playing) {
          playingSub?.remove();
          playingSub = undefined;
          cb();
        }
      });
    },
    duration: () => {
      const d = p.duration;
      return typeof d === 'number' && d > 0 ? d : undefined;
    },
    release: () => {
      sub?.remove();
      sub = undefined;
      playingSub?.remove();
      playingSub = undefined;
      if (entry && !entry.dead) {
        try {
          p.pause();
        } catch {
          entry.dead = true;
        }
        if (!entry.dead) {
          entry.busy = false; // trả về pool, không huỷ
          return;
        }
      }
      if (entry) {
        if (pool.get(entry.src) === entry) pool.delete(entry.src);
        entry.busy = false;
      }
      destroy(p);
    },
  };
}

export const expoPlayerFactory: PlayerFactory = Object.assign(
  (source: number, opts?: { fresh?: boolean }): Player => {
    const entry = opts?.fresh ? undefined : pool.get(source);
    if (entry && !entry.busy && !entry.dead) {
      entry.busy = true;
      return wrap(entry.p, entry);
    }
    return wrap(createAudioPlayer(source)); // yêu cầu player mới / chưa preload / đang bận (phát chồng): tạo mới, release sau khi dùng
  },
  {
    warm(sources: number[]) {
      for (const s of sources) {
        if (pool.size >= MAX_POOL) break;
        const old = pool.get(s);
        if (old && !old.dead) continue;
        try {
          pool.set(s, { src: s, p: createAudioPlayer(s), busy: false, played: false, dead: false });
        } catch {
          // file hỏng: bỏ qua, lúc phát sẽ báo thiếu (T076)
        }
      }
    },
    clear(keep: Set<number>) {
      for (const [s, e] of pool) {
        if (keep.has(s)) continue;
        pool.delete(s);
        if (e.busy) e.dead = true; // đang phát: wrap.release() sẽ release khi xong
        else destroy(e.p);
      }
    },
  },
);

export const configureAudioMode = () =>
  setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false });
