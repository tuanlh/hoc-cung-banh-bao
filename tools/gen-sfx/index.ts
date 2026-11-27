import fs from 'node:fs';
import path from 'node:path';
import { ASSETS } from '../lib/content';

/**
 * Sinh sfx (whoosh, tap, pop, ting, boing, yay, celebrate, trophy-fanfare) ở 44.1 kHz.
 * Khi chưa có file .m4a, script xuất .wav để `ffmpeg` (hoặc `npm run content:optimize`)
 * chuẩn hoá về -16 LUFS, 44.1 kHz, AAC 160 kbps (.m4a):
 *   ffmpeg -y -i <name>.wav -af loudnorm=I=-16:TP=-1.5:LRA=11 -ar 44100 -ac 1 -c:a aac -b:a 160k <name>.m4a
 */
const RATE = 44100;

function wav(samples: Float32Array): Buffer {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767 * 0.65), 44 + i * 2);
  return buf;
}

/** Sóng sin có tần số thay đổi f0 -> f1 và bao biên độ giảm dần. */
function tone(ms: number, f0: number, f1: number, decay = 4): Float32Array {
  const n = Math.floor((RATE * ms) / 1000);
  const out = new Float32Array(n);
  let phase = 0;
  const att = Math.max(1, Math.floor(RATE * 0.004));
  for (let i = 0; i < n; i++) {
    const t = i / n;
    phase += (2 * Math.PI * (f0 + (f1 - f0) * t)) / RATE;
    out[i] = Math.sin(phase) * Math.exp(-decay * t) * Math.min(1, i / att);
  }
  return out;
}

/** Chuông 'ting' trong trẻo (E6 + hoạ âm 2x, 3x), attack ~8 ms, suy giảm mũ, fade out cuối. */
function bell(ms = 900): Float32Array {
  const n = Math.floor((RATE * ms) / 1000);
  const out = new Float32Array(n);
  const partials: [number, number, number][] = [[1318.5, 1, 0.22], [1320.5, 0.25, 0.22], [2637, 0.35, 0.12], [3951, 0.08, 0.06]];
  const fade = Math.floor(RATE * 0.12);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let v = 0;
    for (const [f, a, tau] of partials) v += a * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / tau);
    v *= Math.min(1, t / 0.008);
    if (i >= n - fade) v *= ((n - i) / fade) ** 2;
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  for (let i = 0; i < n; i++) out[i] = (out[i] / peak) * 0.56 / 0.65;
  return out;
}

const concat = (...a: Float32Array[]) => {
  const out = new Float32Array(a.reduce((s, x) => s + x.length, 0));
  let o = 0;
  for (const x of a) { out.set(x, o); o += x.length; }
  return out;
};

/** Nhiễu lọc băng thông trượt dần (whoosh lật trang), ~250ms. */
function whoosh(ms = 250): Float32Array {
  const n = Math.floor((RATE * ms) / 1000);
  const out = new Float32Array(n);
  let lp = 0;
  let seed = 12345;
  for (let i = 0; i < n; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    const t = i / n;
    const a = 0.1 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.3));
    lp += a * (noise - lp);
    out[i] = lp * Math.sin(Math.PI * t) ** 1.5 * 0.6;
  }
  return out;
}

type VoiceKind = 'glock' | 'harp' | 'chime';
interface NoteSpec { startMs: number; freq: number; durMs: number; gain: number; voice: VoiceKind }

/** Tổng hợp nhiều nốt nhạc (glockenspiel, harp, chime) với hoạ âm ấm, detune lấp lánh và đuôi ngân mượt. */
function renderNotes(totalMs: number, notes: NoteSpec[]): Float32Array {
  const total = Math.floor((RATE * totalMs) / 1000);
  const out = new Float32Array(total);
  for (const note of notes) {
    const start = Math.floor((RATE * note.startMs) / 1000);
    const len = Math.min(total - start, Math.floor((RATE * note.durMs) / 1000));
    if (len <= 0) continue;
    const partials: [number, number, number][] =
      note.voice === 'glock'
        ? [[1, 1.0, 0.42], [1.0014, 0.22, 0.36], [2.0, 0.34, 0.22], [3.0, 0.12, 0.11], [4.0, 0.04, 0.06]]
        : note.voice === 'harp'
          ? [[1, 1.0, 0.62], [2.0, 0.42, 0.36], [3.0, 0.18, 0.20], [4.0, 0.06, 0.10]]
          : [[1, 0.9, 0.78], [1.002, 0.35, 0.72], [2.0, 0.40, 0.42], [2.756, 0.14, 0.24], [4.0, 0.08, 0.14]];
    const attackSec = note.voice === 'harp' ? 0.012 : 0.005;
    const fadeLen = Math.floor(RATE * 0.14);
    for (let i = 0; i < len; i++) {
      const t = i / RATE;
      let v = 0;
      for (const [ratio, amp, tau] of partials) {
        v += amp * Math.sin(2 * Math.PI * note.freq * ratio * t) * Math.exp(-t / tau);
      }
      // Chạm búa mềm khi khởi đầu cho glock/chime để tiếng sáng mà không gắt
      if (note.voice !== 'harp' && t < 0.018) {
        v += 0.16 * Math.sin(2 * Math.PI * note.freq * 5.2 * t) * Math.exp(-t / 0.004);
      }
      v *= Math.min(1, t / attackSec);
      if (i >= len - fadeLen) v *= ((len - i) / fadeLen) ** 2;
      out[start + i] += v * note.gain;
    }
  }
  const tailFade = Math.floor(RATE * 0.18);
  let peak = 0;
  for (let i = 0; i < total; i++) {
    if (i >= total - tailFade) out[i] *= ((total - i) / tailFade) ** 2;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0) {
    for (let i = 0; i < total; i++) out[i] = (out[i] / peak) * 0.9;
  }
  return out;
}

/**
 * Âm chúc mừng hoàn thành bài (`sfx/celebrate`): giai điệu glockenspiel + harp Đô trưởng
 * đi lên tươi sáng (C5 → E5 → G5 → C6) kèm hợp âm lấp lánh ấm áp (~1,85s).
 */
function celebrateFanfare(): Float32Array {
  return renderNotes(1850, [
    // Nền harp ấm nâng nhịp
    { startMs: 0, freq: 261.63, durMs: 950, gain: 0.42, voice: 'harp' },    // C4
    { startMs: 45, freq: 392.0, durMs: 900, gain: 0.34, voice: 'harp' },    // G4
    // Chuỗi glockenspiel đi lên vui tươi
    { startMs: 0, freq: 523.25, durMs: 550, gain: 0.72, voice: 'glock' },   // C5
    { startMs: 115, freq: 659.25, durMs: 550, gain: 0.78, voice: 'glock' }, // E5
    { startMs: 230, freq: 783.99, durMs: 650, gain: 0.84, voice: 'glock' }, // G5
    { startMs: 360, freq: 1046.5, durMs: 1350, gain: 1.0, voice: 'glock' }, // C6
    // Hợp âm harp + chime đuôi lấp lánh
    { startMs: 360, freq: 523.25, durMs: 1200, gain: 0.48, voice: 'harp' }, // C5
    { startMs: 410, freq: 659.25, durMs: 1150, gain: 0.44, voice: 'harp' }, // E5
    { startMs: 460, freq: 783.99, durMs: 1100, gain: 0.44, voice: 'harp' }, // G5
    { startMs: 520, freq: 1318.51, durMs: 1200, gain: 0.56, voice: 'chime' }, // E6
    { startMs: 620, freq: 1567.98, durMs: 1150, gain: 0.48, voice: 'chime' }, // G6
    { startMs: 740, freq: 2093.0, durMs: 1080, gain: 0.34, voice: 'chime' },  // C7 shimmer
  ]);
}

/**
 * Âm chúc mừng nhận cúp hoàn thành chủ đề (`sfx/trophy-fanfare`): fanfare rộn ràng nhiều tầng
 * (G4 → C5 → E5 → G5 → E5 → G5 → C6) kèm dải harp rải và đuôi chuông lấp lánh ấm áp (~2,65s).
 */
function trophyFanfare(): Float32Array {
  return renderNotes(2650, [
    // Nền harp mở đầu
    { startMs: 0, freq: 196.0, durMs: 700, gain: 0.38, voice: 'harp' },     // G3
    { startMs: 130, freq: 261.63, durMs: 950, gain: 0.48, voice: 'harp' },  // C4
    { startMs: 390, freq: 392.0, durMs: 950, gain: 0.44, voice: 'harp' },   // G4
    // Mô-típ kèn chuông glockenspiel rộn ràng
    { startMs: 0, freq: 392.0, durMs: 420, gain: 0.65, voice: 'glock' },    // G4
    { startMs: 130, freq: 523.25, durMs: 440, gain: 0.78, voice: 'glock' }, // C5
    { startMs: 260, freq: 659.25, durMs: 440, gain: 0.82, voice: 'glock' }, // E5
    { startMs: 390, freq: 783.99, durMs: 540, gain: 0.9, voice: 'glock' },  // G5
    { startMs: 580, freq: 659.25, durMs: 380, gain: 0.78, voice: 'glock' }, // E5
    { startMs: 710, freq: 783.99, durMs: 420, gain: 0.88, voice: 'glock' }, // G5
    // Cao trào nhận cúp C6 + hợp âm harp rải + đuôi shimmer
    { startMs: 880, freq: 261.63, durMs: 1650, gain: 0.45, voice: 'harp' },  // C4
    { startMs: 880, freq: 523.25, durMs: 1650, gain: 0.55, voice: 'harp' },  // C5
    { startMs: 880, freq: 1046.5, durMs: 1700, gain: 1.0, voice: 'glock' },  // C6
    { startMs: 930, freq: 659.25, durMs: 1550, gain: 0.50, voice: 'harp' },  // E5
    { startMs: 980, freq: 783.99, durMs: 1500, gain: 0.48, voice: 'harp' },  // G5
    { startMs: 1040, freq: 987.77, durMs: 1400, gain: 0.34, voice: 'chime' }, // B5
    { startMs: 1110, freq: 1318.51, durMs: 1450, gain: 0.62, voice: 'chime' }, // E6
    { startMs: 1200, freq: 1567.98, durMs: 1380, gain: 0.54, voice: 'chime' }, // G6
    { startMs: 1310, freq: 2093.0, durMs: 1280, gain: 0.42, voice: 'chime' },  // C7
    { startMs: 1450, freq: 1567.98, durMs: 1120, gain: 0.30, voice: 'chime' }, // G6 echo
    { startMs: 1580, freq: 2093.0, durMs: 1020, gain: 0.24, voice: 'chime' },  // C7 shimmer tail
  ]);
}

/**
 * Âm chúc mừng giữa hai game (`sfx/round-win`, ~1,5s, không lời): ba nốt glockenspiel nhảy lên rồi hợp âm
 * chuông lấp lánh. Ngắn hơn `celebrate` để vừa màn chuyển 2 giây.
 */
function roundWin(): Float32Array {
  return renderNotes(1500, [
    { startMs: 0, freq: 329.63, durMs: 700, gain: 0.36, voice: 'harp' },     // E4
    { startMs: 0, freq: 659.25, durMs: 420, gain: 0.72, voice: 'glock' },    // E5
    { startMs: 100, freq: 783.99, durMs: 420, gain: 0.8, voice: 'glock' },   // G5
    { startMs: 200, freq: 1046.5, durMs: 480, gain: 0.9, voice: 'glock' },   // C6
    { startMs: 380, freq: 1318.51, durMs: 1050, gain: 1.0, voice: 'glock' }, // E6
    { startMs: 380, freq: 523.25, durMs: 1000, gain: 0.46, voice: 'harp' },  // C5
    { startMs: 430, freq: 783.99, durMs: 950, gain: 0.4, voice: 'harp' },    // G5
    { startMs: 520, freq: 1567.98, durMs: 900, gain: 0.46, voice: 'chime' }, // G6
    { startMs: 640, freq: 2093.0, durMs: 820, gain: 0.32, voice: 'chime' },  // C7
  ]);
}

const SFX: Record<string, Float32Array> = {
  'round-win': roundWin(),
  whoosh: whoosh(),
  tap: tone(90, 700, 500, 6),
  pop: tone(140, 900, 250, 7),
  ting: bell(),
  boing: tone(380, 220, 520, 3),
  yay: concat(tone(120, 523, 523, 2), tone(120, 659, 659, 2), tone(120, 784, 784, 2), tone(300, 1047, 1047, 3)),
  celebrate: celebrateFanfare(),
  'trophy-fanfare': trophyFanfare(),
};

const dir = path.join(ASSETS, 'audio', 'sfx');
fs.mkdirSync(dir, { recursive: true });
const forceWav = process.argv.includes('--wav');
for (const [name, s] of Object.entries(SFX)) {
  const m4a = path.join(dir, `${name}.m4a`);
  if (!forceWav && fs.existsSync(m4a)) continue; // không ghi đè bản thật
  fs.writeFileSync(path.join(dir, `${name}.wav`), wav(s));
}
console.log('content:sfx OK →', Object.keys(SFX).join(', '));
