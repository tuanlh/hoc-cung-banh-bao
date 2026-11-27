// Điều khiển một emulator cho lượt QA nhanh: adb bất đồng bộ (mọi lệnh có trần thời gian), luồng logcat và thực thi từng việc.
// Không dùng Maestro/uiautomator: app tự in toạ độ vùng chạm (QA_EVT targets), bộ chạy bơm `input` thật.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import events from '../lib/events.cjs';
import { checkR1, checkR2, checkR3 } from '../checks/touch.mjs';
import { APP_ID, ANDROID_HOME, PROFILES, killTree, qaEnv } from '../env.mjs';
import { logProblem, maxRemindersPerGame, nextAction } from './plan.mjs';

const { parseQaEvents, checkR10, checkR12 } = events;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const ADB = path.join(ANDROID_HOME, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');

/** Chạy tiến trình bất đồng bộ (không qua shell), trần cứng `timeoutMs`; trả {code, stdout: Buffer, stderr}. */
export function exec(cmd, args, { timeoutMs = 20_000 } = {}) {
  return new Promise((resolve) => {
    const c = spawn(cmd, args, { env: qaEnv(), windowsHide: true });
    const out = [];
    let err = '';
    const timer = setTimeout(() => {
      err += `\nquá trần ${timeoutMs}ms`;
      killTree(c.pid);
    }, timeoutMs);
    c.stdout.on('data', (d) => out.push(d));
    c.stderr.on('data', (d) => (err += d));
    c.on('error', (e) => (err += String(e.message)));
    c.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout: Buffer.concat(out), stderr: err });
    });
  });
}

export const adb = (serial, args, opts) => exec(ADB, ['-s', serial, ...args], opts);
export const sh = async (serial, command, opts) => {
  const r = await adb(serial, ['shell', command], opts);
  return { ...r, text: r.stdout.toString('utf8') };
};

/** Luồng logcat của một máy: tích luỹ sự kiện QA, ảnh chụp vùng chạm mới nhất và lỗi. */
export function openLogcat(serial, logFile) {
  const state = { events: [], snap: undefined, snapAt: 0, problems: [], lastLineAt: Date.now() };
  const file = fs.createWriteStream(logFile, { flags: 'a' });
  const c = spawn(ADB, ['-s', serial, 'logcat', '-v', 'brief', '-T', '1', 'ReactNativeJS:V', 'AndroidRuntime:E', 'ActivityManager:E', 'libc:F', '*:S'], { env: qaEnv(), windowsHide: true });
  let rest = '';
  c.stdout.on('data', (d) => {
    const lines = (rest + d.toString('utf8')).split(/\r?\n/);
    rest = lines.pop();
    for (const line of lines) {
      file.write(`${line}\n`);
      const p = logProblem(line);
      if (p) state.problems.push(p);
      const [ev] = parseQaEvents([line]);
      if (!ev) continue;
      state.lastLineAt = Date.now();
      if (ev.e === 'targets') {
        state.snap = ev;
        state.snapAt = Date.now();
      } else state.events.push(ev);
    }
  });
  return {
    state,
    reset() {
      state.events.length = 0;
      state.problems.length = 0;
      state.snap = undefined;
      state.lastLineAt = Date.now();
    },
    close() {
      killTree(c.pid);
      file.end();
    },
  };
}

export async function screenshot(serial, file) {
  const r = await adb(serial, ['exec-out', 'screencap', '-p'], { timeoutMs: 15_000 });
  if (r.code !== 0 || r.stdout.length < 1000) throw new Error(`screencap lỗi: ${r.stderr.slice(-200)}`);
  fs.writeFileSync(file, r.stdout);
  return file;
}

/** Mở app thẳng vào màn cần kiểm (dừng hẳn trước: mỗi việc độc lập). */
export async function launch(serial, link) {
  await sh(serial, `am force-stop ${APP_ID}`);
  const r = await sh(serial, `am start -a android.intent.action.VIEW -d '${link}' ${APP_ID}`);
  if (r.code !== 0 || /Error:/.test(r.text + r.stderr)) throw new Error(`am start lỗi: ${(r.text + r.stderr).trim().slice(-300)}`);
}

export async function perform(serial, a) {
  if (a.type === 'tap') return sh(serial, `input tap ${a.at.x} ${a.at.y}`);
  if (a.type === 'drag') return sh(serial, `input swipe ${a.from.x} ${a.from.y} ${a.to.x} ${a.to.y} 250`);
  const [start, ...restPts] = a.points;
  const end = restPts.at(-1) ?? start;
  const cmds = [`input motionevent DOWN ${start.x} ${start.y}`, ...restPts.map((p) => `input motionevent MOVE ${p.x} ${p.y}`), `input motionevent UP ${end.x} ${end.y}`];
  return sh(serial, cmds.join('; '), { timeoutMs: 40_000 });
}

class JobFail extends Error {}

const matches = (ev, want) => Object.entries(want).every(([k, v]) => ev[k] === v);

async function waitFor(log, pred, ms, what) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (log.state.problems.length) throw new JobFail(log.state.problems[0]);
    const hit = pred(log.state);
    if (hit) return hit;
    await sleep(60);
  }
  throw new JobFail(`quá ${ms}ms không thấy ${what}`);
}

/** R1–R3 trên đúng ảnh chụp vùng chạm mà bé (bộ chạy) sắp chạm. */
export const MIN_PHYSICAL_TOUCH_DP = 72;

export function layoutViolations(snap) {
  const nodes = [
    { id: '', bounds: { x1: 0, y1: 0, x2: snap.w, y2: snap.h } },
    ...snap.n.filter((r) => r[0].startsWith('target-')).map(([id, x, y, w, h]) => ({ id, bounds: { x1: x, y1: y, x2: x + w, y2: y + h } })),
  ];
  // Ngưỡng 96dp / khe 24dp tính theo dp logic của sân khấu ảo (k); sàn vật lý: 96dp logic không được dưới 72dp thật.
  const k = snap.k ?? 1;
  const dpi = snap.density * k * 160;
  // Vùng thả và vùng "đường tô" không phải nút chạm: không đòi 96dp.
  const results = [checkR1(nodes.filter((n) => !/^target-zone-/.test(n.id)), dpi), checkR2(nodes), checkR3(nodes, dpi)];
  const floor = 96 * k < MIN_PHYSICAL_TOUCH_DP - 0.5 ? [`sân khấu thu quá nhỏ (k=${k.toFixed(2)}): nút 96dp logic chỉ còn ${Math.round(96 * k)}dp thật`] : [];
  return [...floor, ...results.flatMap((r) => r.violations.map((v) => `${r.id} ${JSON.stringify(v)}`))];
}

const MIN_GAP_MS = 250;
const RETRY_MS = 2000;
const MAX_SAME = 10;
export const STALL_MS = 30_000;

/** Đặt cỡ màn cho việc (khoá hướng "tự nhiên" để máy ảo không tự xoay theo cảm biến). */
export async function applyProfile(serial, profile) {
  const { size, density } = PROFILES[profile];
  await sh(serial, `wm size ${size}; wm density ${density}; wm user-rotation lock 0`);
  await sleep(1200);
}
/** Chờ cửa sổ và bố cục đứng yên sau khi xoay giữa lượt. */
const ROTATE_SETTLE_MS = 5000;

/** Chơi bằng chạm/kéo thật cho tới khi `done(state)`. Trả thống kê. */
async function playUntil(serial, log, done, { shot, deadline, rotateTo }) {
  let lastKey = '';
  let lastAt = 0;
  let same = 0;
  let actions = 0;
  let wrongTried = false;
  let shotTaken = false;
  let rotated = false;
  const layout = new Set();
  let progressAt = Date.now();
  let seen = 0;
  while (!done(log.state)) {
    if (log.state.problems.length) throw new JobFail(log.state.problems[0]);
    if (Date.now() > deadline) throw new JobFail('quá trần thời gian của việc');
    if (log.state.events.length !== seen) {
      seen = log.state.events.length;
      progressAt = Date.now();
    }
    if (Date.now() - progressAt > STALL_MS) throw new JobFail(`đứng im ${STALL_MS / 1000}s (không có sự kiện mới), đã thao tác ${actions} lần`);
    const snap = log.state.snap;
    const wrong = !wrongTried ? nextAction(snap, { wrong: true }) : undefined;
    const a = wrong ?? nextAction(snap);
    const now = Date.now();
    if (a && now - lastAt >= MIN_GAP_MS && (a.key !== lastKey || now - lastAt >= RETRY_MS)) {
      same = a.key === lastKey ? same + 1 : 0;
      if (same >= MAX_SAME) throw new JobFail(`chạm ${MAX_SAME} lần vào cùng một chỗ mà không tiến triển (${a.type} ${a.key.slice(0, 200)})`);
      // Chỉ chấm bố cục khi vùng chạm đã đứng yên (cùng toạ độ ở lần đo sau), tránh bắt giữa chuyển động.
      await sleep(180);
      const settled = nextAction(log.state.snap, { wrong: !!wrong });
      if (!settled || settled.key !== a.key) continue;
      for (const v of layoutViolations(log.state.snap)) layout.add(v);
      if (!shotTaken && actions >= 1) {
        shotTaken = true;
        await shot('mid');
      }
      await perform(serial, settled);
      if (wrong) wrongTried = true;
      actions++;
      lastKey = a.key;
      lastAt = Date.now();
    }
    // Xoay giữa lượt: chỉ sau khi app đã NHẬN một thao tác đúng (việc dở dang thật, không phải mới chạm lúc còn đang
    // phản hồi lượt sai); phần còn lại phải chơi tiếp được ở cỡ mới.
    if (rotateTo !== undefined && !rotated && log.state.events.some((e) => e.e === 'feedback' && e.correct)) {
      rotated = true;
      await sleep(600);
      await sh(serial, `wm user-rotation lock ${rotateTo}`);
      await sleep(ROTATE_SETTLE_MS);
      await shot('rotated');
      progressAt = Date.now();
    }
    await sleep(60);
  }
  return { actions, wrongTried, rotated, layout: [...layout] };
}

/** Chạy một việc; trả {id, status: 'pass'|'fail', reasons[], seconds, info, shots[]}. Không bao giờ có trạng thái "bỏ qua". */
export async function runJob(serial, log, job, outDir) {
  const t0 = Date.now();
  const shots = [];
  const info = { serial };
  const reasons = [];
  const shot = async (name) => shots.push(await screenshot(serial, path.join(outDir, `${job.id}__${name}.png`)));
  const has = (want) => (s) => s.events.find((e) => matches(e, want));
  const deadline = Date.now() + Math.max(60_000, job.est * 4000);
  try {
    if (job.profile) {
      info.profile = job.profile;
      await applyProfile(serial, job.profile);
    }
    log.reset();
    await launch(serial, job.url);
    if (job.kind === 'screen') {
      await waitFor(log, has(job.ready), 25_000, `sự kiện sẵn sàng ${JSON.stringify(job.ready)}`);
      await sleep(job.settleMs);
      await shot('ready');
    } else {
      await waitFor(log, (s) => s.events.find((e) => e.e === 'game_ready'), 25_000, 'game_ready');
      if (job.kind === 'idle') {
        await sleep(job.waitMs);
        const reminders = log.state.events.filter((e) => e.e === 'reminder').length;
        info.reminders = reminders;
        if (reminders !== 1) reasons.push(`để yên: cần đúng 1 lời nhắc, có ${reminders}`);
        if (log.state.events.some((e) => ['feedback', 'game_end'].includes(e.e))) reasons.push('để yên mà app tự ghi nhận đáp án/kết thúc game');
        const r10 = checkR10(log.state.events, 5, 0.15);
        if (!r10.info.hints) reasons.push('không có mốc gợi ý nào');
        reasons.push(...r10.violations.map((v) => `R10 ${v.reason}`));
        await shot('ready');
      } else {
        await sleep(400);
        await shot('start');
        const done = job.kind === 'lesson' ? has({ e: 'lesson_end' }) : has({ e: 'game_end', gameType: job.gameType });
        const r = await playUntil(serial, log, done, { shot, deadline, rotateTo: job.rotateTo });
        if (job.rotateTo !== undefined && !r.rotated) reasons.push('chưa kịp xoay giữa lượt (game kết thúc trước khi xoay được)');
        info.actions = r.actions;
        info.wrongTried = r.wrongTried;
        if (!r.actions) reasons.push('game kết thúc mà bộ chạy không chạm lần nào');
        reasons.push(...r.layout);
        if (maxRemindersPerGame(log.state.events) > 1) reasons.push('hơn 1 lời nhắc trong một màn chơi');
        reasons.push(...checkR12(log.state.events, { expectLessonEnd: job.kind === 'lesson' }).violations.map((v) => `R12 ${v.reason}`));
        if (job.kind === 'lesson') {
          await sleep(1500);
          await shot('end');
        }
      }
    }
    const alive = await sh(serial, `pidof ${APP_ID}`);
    if (!alive.text.trim()) reasons.push('app đã thoát/crash');
    reasons.push(...log.state.problems);
  } catch (e) {
    reasons.push(e instanceof JobFail ? e.message : `lỗi bộ chạy: ${e.message}`);
    try {
      await shot('fail');
    } catch {
      /* máy không chụp được */
    }
  }
  return { id: job.id, status: reasons.length ? 'fail' : 'pass', reasons: [...new Set(reasons)], seconds: +((Date.now() - t0) / 1000).toFixed(1), info, shots };
}
