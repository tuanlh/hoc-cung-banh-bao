// T147: hàm thuần cho kiểm định giọng đọc (không chạm đĩa/ffmpeg) — có unit test ở tests/unit/qa/voicecheck.test.mjs.
// Ngưỡng theo execution-plan.md L47.

export const THRESHOLDS = {
  secPerSyllable: { min: 0.18, max: 0.45 },
  silenceMs: 300, // im lặng đầu/cuối phải < 300 ms
  lufs: { target: -16, tol: 2 },
  truePeakMax: -1, // dBTP
  cerMax: 0.15, // CER > 15% thì cờ
  minDurationSec: 0.1,
};

/** Đếm âm tiết. vi: số "tiếng" (token có chữ, tách khoảng trắng). en: heuristic nguyên âm. */
export function countSyllables(text, lang) {
  const tokens = String(text).trim().split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t));
  if (lang === 'vi') return tokens.length;
  let total = 0;
  for (const t of tokens) {
    const w = t.toLowerCase().replace(/[^a-z]/g, '');
    if (!w) continue;
    let groups = (w.match(/[aeiouy]+/g) ?? []).length;
    // "e" câm cuối từ (make, apple vẫn giữ vì "le"): trừ khi chỉ còn 1 nhóm
    if (groups > 1 && /[^aeiouy]e$/.test(w) && !/[^aeiouy]le$/.test(w)) groups -= 1;
    total += Math.max(1, groups);
  }
  return total;
}

/** Chuẩn hoá để so sánh: NFC, chữ thường, bỏ dấu câu, gộp khoảng trắng. */
export function normalizeText(s) {
  return String(s)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a, b) {
  const x = Array.from(a);
  const y = Array.from(b);
  if (!x.length) return y.length;
  if (!y.length) return x.length;
  let prev = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[y.length];
}

/** Character error rate giữa văn bản kỳ vọng và kết quả ASR (sau chuẩn hoá, bỏ khoảng trắng). */
export function cer(expected, hypothesis) {
  const r = normalizeText(expected).replace(/ /g, '');
  const h = normalizeText(hypothesis).replace(/ /g, '');
  if (!r.length) return h.length ? 1 : 0;
  return levenshtein(r, h) / r.length;
}

/** Thời lượng giọng thực (giây) = tổng − im lặng đầu − im lặng đuôi (ms). Không âm; clip toàn im lặng => 0. */
export function speechDuration(totalSec, leadMs = 0, trailMs = 0) {
  if (!(totalSec > 0)) return 0;
  return Math.max(0, totalSec - (leadMs + trailMs) / 1000);
}

/** Phân loại độ dài: trả {status, secPerSyl}. status: pass|short|long|na. */
export function classifyDuration(durationSec, syllables, th = THRESHOLDS) {
  if (!(syllables > 0) || !(durationSec > 0)) return { status: 'na', secPerSyl: null };
  const secPerSyl = durationSec / syllables;
  if (secPerSyl < th.secPerSyllable.min) return { status: 'short', secPerSyl };
  if (secPerSyl > th.secPerSyllable.max) return { status: 'long', secPerSyl };
  return { status: 'pass', secPerSyl };
}

export function classifySilence(leadMs, trailMs, th = THRESHOLDS) {
  const lead = leadMs >= th.silenceMs;
  const trail = trailMs >= th.silenceMs;
  return { lead, trail, status: lead || trail ? 'fail' : 'pass' };
}

/** lufs null/-Infinity (clip quá ngắn) => na. */
export function classifyLoudness(lufs, truePeak, th = THRESHOLDS) {
  if (lufs == null || !Number.isFinite(lufs)) return { status: 'na', lufsOk: null, peakOk: null };
  const lufsOk = Math.abs(lufs - th.lufs.target) <= th.lufs.tol;
  const peakOk = truePeak == null || !Number.isFinite(truePeak) ? true : truePeak <= th.truePeakMax;
  return { status: lufsOk && peakOk ? 'pass' : 'fail', lufsOk, peakOk };
}

export function classifyCer(value, th = THRESHOLDS) {
  if (value == null) return 'na';
  return value > th.cerMax ? 'fail' : 'pass';
}

/** Parse stderr của `ffmpeg -af ebur128=peak=true`: lấy khối Summary cuối. */
export function parseEbur128(stderr) {
  const idx = stderr.lastIndexOf('Summary:');
  const s = idx >= 0 ? stderr.slice(idx) : stderr;
  const num = (re) => {
    const m = s.match(re);
    if (!m) return null;
    return /inf/i.test(m[1]) ? -Infinity : parseFloat(m[1]);
  };
  return {
    lufs: num(/\bI:\s+(-?inf|-?[\d.]+)\s+LUFS/i),
    lra: num(/\bLRA:\s+(-?inf|-?[\d.]+)\s+LU\b/i),
    truePeak: num(/True peak:\s*\n?\s*Peak:\s+(-?inf|-?[\d.]+)\s+dBFS/i),
  };
}

/** Parse stderr của silencedetect => im lặng đầu/cuối (ms). */
export function parseSilence(stderr, durationSec) {
  const ranges = [];
  let cur = null;
  for (const line of stderr.split(/\r?\n/)) {
    const s = line.match(/silence_start:\s*(-?[\d.]+)/);
    if (s) { cur = { start: Math.max(0, parseFloat(s[1])), end: null }; ranges.push(cur); continue; }
    const e = line.match(/silence_end:\s*(-?[\d.]+)/);
    if (e && cur) cur.end = parseFloat(e[1]);
  }
  let leadMs = 0;
  let trailMs = 0;
  const first = ranges[0];
  if (first && first.start <= 0.02) leadMs = ((first.end ?? durationSec) - 0) * 1000;
  const last = ranges[ranges.length - 1];
  if (last && (last.end == null || last.end >= durationSec - 0.03)) {
    trailMs = Math.max(0, durationSec - last.start) * 1000;
  }
  // Clip toàn im lặng: cả đầu lẫn cuối đều là cả clip
  return { leadMs: Math.round(leadMs), trailMs: Math.round(trailMs) };
}

/** Văn bản kỳ vọng cho CER; null nếu không nên chấm (chữ cái đọc chậm kiểu "A … A as in apple … A"). */
export function expectedSpeech(need) {
  if (need.letter) return null;
  if (need.parts) return need.parts.filter((p) => typeof p === 'string').join(' ');
  return need.text;
}

/** PRNG tái lập (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chọn n phần tử ngẫu nhiên không lặp (Fisher-Yates, seed cố định) theo thứ tự ổn định. */
export function sampleSeeded(items, n, seed) {
  const rnd = mulberry32(seed);
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.min(n, a.length));
}
