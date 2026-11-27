// T148: bot stress + monkey + quét FATAL/ANR (R14). Dùng (qa:bot):
//   node tools/qa/bot.mjs stress  [--taps 200] [--rate 10] [--multi 1..3] [--device serial]   chạm dồn ~rate lượt/giây (adb input tap, "đập loạn");
//                                  --multi k: mỗi lượt bắn k lệnh tap song song ở k điểm khác nhau (giả lập nhiều ngón), mặc định 1
//   node tools/qa/bot.mjs monkey  [--events 3000] [--seed 1 | --seeds 1,2,3] [--pinch pct] [--device serial]  adb monkey chỉ trong package app;
//                                  --seeds chạy tuần tự nhiều seed (mỗi seed quét crash riêng); --pinch pct = --pct-pinchzoom (2 ngón), mặc định 0
//   node tools/qa/bot.mjs all                                                     stress rồi monkey
//   Mọi chế độ: --out <file> ghi thêm JSON kết quả ra file (UTF-8)
// Điểm chạm của stress: ưu tiên bounds các `target-*` đọc từ `maestro hierarchy` (cách C, CHỈ cho stress/monkey);
// không có thì chạm ngẫu nhiên trong màn. Sau mỗi pha: quét logcat tìm FATAL EXCEPTION / ANR của app và kiểm tra app còn chạy.
// Kết quả JSON ra stdout (exit 1 nếu có FATAL/ANR/app chết). Chạy trên thiết bị đã mở sẵn game (vd bằng `qa:scenario <id>`).
import { pickDevice, adb, clearLogcat, ensureDevice, MONKEY_TIMEOUT_MS, APP_ID } from './env.mjs';
import { getHierarchy, center, sleep } from './lib/device.mjs';
import perf from './lib/perf.cjs';
import { parseBotArgs, buildMonkeyArgs, buildStressLines } from './lib/bot-cmds.mjs';
import { writeFileSync } from 'node:fs';

function appAlive(serial) {
  return adb(serial, ['shell', 'pidof', APP_ID]).stdout.trim().length > 0;
}

function crashes(serial) {
  const log = adb(serial, ['logcat', '-d', '-b', 'main,crash,system']).stdout;
  return perf.findCrashes(log, APP_ID);
}

function screenSize(serial) {
  const m = /(\d+)x(\d+)/.exec(adb(serial, ['shell', 'wm', 'size']).stdout.split('\n').pop() || adb(serial, ['shell', 'wm', 'size']).stdout);
  return m ? { w: +m[1], h: +m[2] } : { w: 2400, h: 1080 };
}

/** Điểm chạm: tâm các target-* (+ nhiễu), hoặc ngẫu nhiên nếu không có. Chú ý: wm size có thể ở dạng dọc; dùng bounds gốc nếu có. */
function touchPoints(serial) {
  try {
    const { nodes } = getHierarchy(serial);
    const t = nodes.filter((n) => /^target-/.test(n.id) && n.bounds).map((n) => center(n.bounds));
    if (t.length) return t;
  } catch {
    /* rơi xuống ngẫu nhiên */
  }
  return null;
}

export async function stress(serial, { taps = 200, rate = 10, multi = 1 } = {}) {
  const { w, h } = screenSize(serial);
  const pts = touchPoints(serial);
  // Một phiên `adb shell` duy nhất chạy vòng lặp tap để đạt ~rate lượt/giây (spawn adb từng lệnh quá chậm).
  // multi > 1: mỗi lượt k lệnh `input tap &` song song rồi `wait` (xem lib/bot-cmds.mjs).
  const lines = buildStressLines({ taps, rate, multi, pts, w, h });
  clearLogcat(serial);
  const t0 = Date.now();
  // Thời hạn = thời gian lý thuyết (taps/rate) + 60s dự phòng; hết giờ -> QaTimeoutError (kèm lệnh), không treo vô hạn.
  const r = adb(serial, ['shell'], { input: `${lines.join('\n')}\nexit\n`, timeout: Math.ceil((taps / rate) * 1000) + 60_000 });
  const elapsedMs = Date.now() - t0;
  await sleep(1500);
  return { mode: 'stress', taps, rate, multi, elapsedMs, targets: pts ? pts.length : 0, adbExit: r.code, alive: appAlive(serial), crashes: crashes(serial) };
}

export async function monkey(serial, { events = 3000, seed = 1, pinch = 0 } = {}) {
  clearLogcat(serial);
  const t0 = Date.now();
  const r = adb(serial, buildMonkeyArgs(APP_ID, { events, seed, pinch }), { timeout: MONKEY_TIMEOUT_MS });
  const elapsedMs = Date.now() - t0;
  await sleep(1500);
  return { mode: 'monkey', events, seed, pinch, elapsedMs, exit: r.code, alive: appAlive(serial), crashes: crashes(serial), tail: r.stdout.split('\n').slice(-4).join('\n') };
}

if (process.argv[1] && process.argv[1].endsWith('bot.mjs')) {
  const o = parseBotArgs(process.argv.slice(2));
  const { mode } = o;
  const serial = pickDevice(o.device);
  if (!ensureDevice(serial)) {
    console.error(`Thiết bị ${serial} không sẵn sàng (adb get-state != device) sau 60s: dừng, không chạy bot.`);
    process.exit(3);
  }
  const out = [];
  if (mode === 'stress' || mode === 'all') out.push(await stress(serial, { taps: o.taps, rate: o.rate, multi: o.multi }));
  if (mode === 'monkey' || mode === 'all') {
    // Mỗi seed một pha riêng (quét crash riêng); app chết thì dừng, các seed sau không còn ý nghĩa.
    for (const seed of o.seeds) {
      const r = await monkey(serial, { events: o.events, seed, pinch: o.pinch });
      out.push(r);
      if (!r.alive) break;
    }
  }
  const bad = out.some((p) => !p.alive || p.crashes.length);
  const json = JSON.stringify({ pass: !bad, phases: out }, null, 2);
  console.log(json);
  if (o.out) writeFileSync(o.out, json, 'utf8');
  process.exit(bad ? 1 : 0);
}
