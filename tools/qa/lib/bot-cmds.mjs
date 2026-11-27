// Phần thuần hàm của bot.mjs (không đụng adb) để test đơn vị: parse args, dựng lệnh monkey, dựng script stress đa điểm chạm.

const num = (v, d) => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) ? n : d;
};

/** Parse "1,2,3" -> [1,2,3]; bỏ phần tử không phải số; rỗng -> null. */
export function parseSeeds(s) {
  if (s === undefined || s === null) return null;
  const l = String(s)
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x !== '')
    .map(Number)
    .filter((n) => Number.isFinite(n));
  return l.length ? l : null;
}

/** argv (đã bỏ node + script) -> tuỳ chọn bot. Mặc định giữ hành vi cũ (multi=1, pinch=0). */
export function parseBotArgs(argv) {
  const a = argv;
  const mode = a[0] && !a[0].startsWith('--') ? a[0] : 'all';
  const val = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
  const seed = num(val('--seed'), 1);
  const seeds = parseSeeds(val('--seeds')) || [seed];
  return {
    mode,
    taps: num(val('--taps'), 200),
    rate: num(val('--rate'), 10),
    events: num(val('--events'), 3000),
    seed,
    seeds,
    pinch: Math.min(100, Math.max(0, num(val('--pinch'), 0))),
    multi: Math.min(3, Math.max(1, Math.round(num(val('--multi'), 1)))),
    out: val('--out'),
    device: val('--device'),
  };
}

/** Đối số `adb shell` cho monkey. pinch > 0 thì thêm --pct-pinchzoom (sự kiện 2 ngón). */
export function buildMonkeyArgs(appId, { events = 3000, seed = 1, pinch = 0 } = {}) {
  const args = ['shell', 'monkey', '-p', appId, '--throttle', '100', '--ignore-crashes', '--ignore-timeouts'];
  if (pinch > 0) args.push('--pct-pinchzoom', String(pinch));
  args.push('-s', String(seed), String(events));
  return args;
}

/**
 * Dựng các dòng script cho một phiên `adb shell`. Mỗi "lượt" = k lệnh `input tap` ở k điểm khác nhau chạy song song (`&`) rồi `wait; sleep`.
 * multi=1 giữ đúng dạng cũ: `input tap x y; sleep d`.
 * pts: tâm các target-* (hoặc null -> random toàn màn {w,h}); rand: hàm [0,1) (tiêm được để test).
 * Số lượt = taps (mỗi lượt tính 1 "tap" cho nhịp rate; tổng lệnh tap = taps * multi).
 */
export function buildStressLines({ taps, rate, multi = 1, pts = null, w = 2400, h = 1080, rand = Math.random }) {
  const lines = [];
  const delay = (1 / rate).toFixed(2);
  const jitter = () => Math.floor(rand() * 20 - 10);
  for (let i = 0; i < taps; i++) {
    const cmds = [];
    if (pts && pts.length) {
      // Chọn multi điểm khác nhau từ tập target (nếu >= multi), quay vòng theo i; nếu thiếu thì bù bằng điểm random toàn màn.
      const used = new Set();
      for (let j = 0; j < multi; j++) {
        let p;
        if (pts.length >= multi) {
          let idx = (i * multi + j + Math.floor(rand() * pts.length)) % pts.length;
          for (let t = 0; t < pts.length && used.has(idx); t++) idx = (idx + 1) % pts.length;
          used.add(idx);
          p = pts[idx];
        } else if (j < pts.length) {
          p = pts[(i + j) % pts.length];
        } else {
          p = { x: Math.floor(rand() * w), y: Math.floor(rand() * h) };
          cmds.push(`input tap ${p.x} ${p.y}`);
          continue;
        }
        cmds.push(`input tap ${p.x + jitter()} ${p.y + jitter()}`);
      }
    } else {
      for (let j = 0; j < multi; j++) cmds.push(`input tap ${Math.floor(rand() * w)} ${Math.floor(rand() * h)}`);
    }
    if (multi <= 1) lines.push(`${cmds[0]}; sleep ${delay}`);
    else lines.push(`${cmds.map((c) => `${c} &`).join(' ')} wait; sleep ${delay}`);
  }
  return lines;
}
