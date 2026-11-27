// Môi trường QA dùng chung (T143): JAVA_HOME/ANDROID_HOME/PATH, chọn thiết bị, profile màn hình, helper adb.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import timingLib from './lib/timing.cjs';
import { prepareAfterBoot } from './lib/avd.mjs';

const { QaTimeoutError } = timingLib;
export { QaTimeoutError };

export const APP_ID = 'com.banhbao.hoccung';
export const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
export const BB_ROOT = 'C:\\bb';
export const JAVA_HOME = process.env.QA_JAVA_HOME || 'C:\\Program Files\\Android\\Android Studio\\jbr';
export const ANDROID_HOME = process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
export const MAESTRO_HOME = process.env.QA_MAESTRO_HOME || 'C:\\tools\\maestro';
/** Cỡ màn giả lập (wm size theo hướng "tự nhiên" của máy). Cạnh ngắn ≥ 600dp thì Android 16+ bỏ khoá ngang. */
export const PROFILES = {
  a22: { size: '720x1600', density: '320' }, // 800x360dp ngang: cỡ tham chiếu
  small: { size: '720x1280', density: '320' }, // 640x360dp: điện thoại nhỏ nhất được hỗ trợ
  tab10: { size: '2560x1600', density: '320' }, // 1280x800dp: tablet 10" ngang
  tab43: { size: '2048x1536', density: '320' }, // 1024x768dp: tablet 4:3
  fold: { size: '1680x1400', density: '320' }, // 840x700dp: máy gập mở (gần vuông)
  port: { size: '1600x2560', density: '320' }, // 800x1280dp: tablet cầm dọc
  native: null,
};

/** Trả về bản sao process.env đã đặt JAVA_HOME, ANDROID_HOME, PATH. */
export function qaEnv(extra = {}) {
  const add = [
    path.join(JAVA_HOME, 'bin'),
    path.join(ANDROID_HOME, 'platform-tools'),
    path.join(ANDROID_HOME, 'emulator'),
    path.join(MAESTRO_HOME, 'bin'),
  ];
  const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') || 'PATH';
  const env = { ...process.env, JAVA_HOME, ANDROID_HOME, ANDROID_SDK_ROOT: ANDROID_HOME, ...extra };
  env[pathKey] = [...add, process.env[pathKey] || ''].join(path.delimiter);
  return env;
}

/** Thời hạn mặc định (ms): adb nhanh 30s; lệnh khác không giới hạn trừ khi truyền opts.timeout. */
export const ADB_TIMEOUT_MS = 30_000;
export const MAESTRO_HIERARCHY_TIMEOUT_MS = 60_000;
export const FFMPEG_TIMEOUT_MS = 120_000;
export const MAESTRO_TEST_TIMEOUT_MS = 15 * 60_000;
export const MONKEY_TIMEOUT_MS = 10 * 60_000;
export const STOP_RECORD_TIMEOUT_MS = 15_000;
/** Chốt chặn cuối cho mọi lệnh đồng bộ không khai timeout (không còn "không giới hạn"). Truyền opts.timeout để đổi. */
export const OTHER_CMD_TIMEOUT_MS = 10 * 60_000;
/** Timeout mặc định của run() theo lệnh: adb 30s, maestro 120s (lệnh nhanh như hierarchy), còn lại 10 phút. */
export function defaultTimeoutFor(cmd) {
  if (cmd === 'adb') return ADB_TIMEOUT_MS;
  if (/maestro/i.test(String(cmd))) return 2 * MAESTRO_HIERARCHY_TIMEOUT_MS;
  return OTHER_CMD_TIMEOUT_MS;
}

/**
 * Chạy lệnh (qua shell để tìm .bat/.cmd), trả {code, stdout, stderr}.
 * opts.timeout (ms): mặc định 30s cho `adb`, không giới hạn cho lệnh khác. Hết giờ -> ném QaTimeoutError (kèm lệnh),
 * trừ khi opts.throwOnTimeout === false (khi đó trả {code:-1, timedOut:true}).
 */
export function run(cmd, args = [], opts = {}) {
  const timeout = opts.timeout ?? defaultTimeoutFor(cmd);
  const r = spawnSync(cmd, args, {
    env: qaEnv(opts.env), encoding: 'utf8', shell: true, maxBuffer: 256 * 1024 * 1024,
    cwd: opts.cwd, input: opts.input, stdio: opts.inherit ? 'inherit' : 'pipe',
    timeout: timeout || undefined, killSignal: 'SIGKILL', windowsHide: true,
  });
  if (r.error && r.error.code === 'ETIMEDOUT') {
    if (opts.throwOnTimeout === false) return { code: -1, timedOut: true, stdout: r.stdout || '', stderr: r.stderr || '' };
    throw new QaTimeoutError(cmd, args, timeout);
  }
  return { code: r.status ?? -1, stdout: r.stdout || '', stderr: r.stderr || '' };
}

/** Giết cả cây tiến trình (shell:true trên Windows chỉ giết cmd.exe nếu dùng kill thường). */
export function killTree(pid) {
  if (!pid) return;
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 15_000 });
    else process.kill(pid, 'SIGKILL');
  } catch { /* đã thoát */ }
}

const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

/** Ngưỡng phát hiện host ngủ: nhịp heartbeat 5s; hai nhịp cách nhau > 60s -> coi là suspend (env QA_SUSPEND_GAP_MS / QA_HEARTBEAT_MS). */
export const HEARTBEAT_MS = Number(process.env.QA_HEARTBEAT_MS) || 5_000;
export const SUSPEND_GAP_MS = Number(process.env.QA_SUSPEND_GAP_MS) || 60_000;

let lastResumeAt = null;
/** Thời điểm (ms epoch) host thức dậy gần nhất mà một monitor phát hiện, hoặc null. */
export const getLastResumeAt = () => lastResumeAt;
/** Đặt lại (dành cho test). */
export const _setLastResumeAt = (v) => { lastResumeAt = v; };

/**
 * Giám sát "host ngủ": setInterval(heartbeatMs); nếu hai lần chạy cách nhau > gapMs (vòng lặp sự kiện bị treo/host S3) thì phần dư
 * (gap - heartbeatMs) được cộng vào suspendedMs. Dừng bằng stop(). `now` tiêm được để test.
 */
export function createSuspendMonitor({ heartbeatMs = HEARTBEAT_MS, gapMs = SUSPEND_GAP_MS, now = Date.now } = {}) {
  let last = now();
  let suspendedMs = 0;
  let resumedAt = null;
  const tick = () => {
    const t = now();
    const gap = t - last;
    last = t;
    if (gap > gapMs) { suspendedMs += gap - heartbeatMs; resumedAt = t; lastResumeAt = t; }
  };
  const timer = setInterval(tick, heartbeatMs);
  timer.unref?.();
  return {
    tick,
    stop() { tick(); clearInterval(timer); },
    get suspendedMs() { return suspendedMs; },
    get suspended() { return suspendedMs > 0; },
    get resumedAt() { return resumedAt; },
  };
}

/** Ngưỡng stall mặc định (ms): một lệnh maestro chờ tối đa 15s nên 180s không có log/ảnh mới = đứng im. Env QA_STALL_MS. */
export const STALL_MS_DEFAULT = 180_000;
export function stallMs() {
  const n = Number(process.env.QA_STALL_MS);
  return n > 0 ? n : STALL_MS_DEFAULT;
}

/**
 * Dấu hiệu hoạt động của nhóm đường dẫn (file hoặc thư mục, duyệt tối đa 4 cấp/2000 mục): chuỗi `mtimeMax|tổngKB|số mục`.
 * Đổi giá trị = có log/ảnh mới. Đường dẫn không tồn tại bị bỏ qua.
 */
export function activitySignature(paths, { maxEntries = 2000 } = {}) {
  let stamp = 0; let size = 0; let count = 0;
  const visit = (p, depth) => {
    if (count > maxEntries) return;
    let st;
    try { st = fs.statSync(p); } catch { return; }
    count++;
    stamp = Math.max(stamp, st.mtimeMs);
    if (st.isDirectory()) {
      if (depth >= 4) return;
      let names = [];
      try { names = fs.readdirSync(p); } catch { /* không đọc được */ }
      for (const n of names) visit(path.join(p, n), depth + 1);
    } else size += st.size;
  };
  for (const p of paths) if (p) visit(p, 0);
  return `${Math.round(stamp)}|${size}|${count}`;
}

/** Thời điểm (ms epoch) hoạt động gần nhất của nhóm đường dẫn (mtime lớn nhất), 0 nếu không có gì. */
export function lastActivityMs(paths) {
  return Number(activitySignature(paths).split('|')[0]) || 0;
}

/** Danh sách tiến trình Windows {pid, cmd} (Get-CimInstance). Rỗng nếu không phải Windows hoặc lỗi. */
export function listProcesses() {
  if (process.platform !== 'win32') return [];
  const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command',
    'Get-CimInstance Win32_Process | Select-Object ProcessId,CommandLine | ConvertTo-Json -Compress'], { encoding: 'utf8', timeout: 30_000, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  try {
    const j = JSON.parse(r.stdout || '[]');
    return (Array.isArray(j) ? j : [j]).filter((p) => p && p.CommandLine).map((p) => ({ pid: p.ProcessId, cmd: String(p.CommandLine) }));
  } catch { return []; }
}

/** Tiến trình còn sống có CommandLine chứa TẤT CẢ chuỗi trong `needles` (không phân biệt hoa/thường), trừ chính tiến trình này và công cụ dò. */
export function findProcesses(needles) {
  const ns = needles.map((n) => String(n).toLowerCase());
  return listProcesses().filter((p) => p.pid !== process.pid && !/Get-CimInstance/.test(p.cmd) && ns.every((n) => p.cmd.toLowerCase().includes(n)));
}

/** Gói app của driver Maestro trên thiết bị. */
export const MAESTRO_PACKAGES = ['dev.mobile.maestro', 'dev.mobile.maestro.test'];

/** Dọn driver Maestro trên thiết bị (trước retry): `adb forward --remove-all` + force-stop 2 gói driver; bỏ qua mọi lỗi. */
export function cleanMaestroDriver(serial) {
  if (!serial) return;
  for (const a of [['forward', '--remove-all'], ...MAESTRO_PACKAGES.map((p) => ['shell', 'am', 'force-stop', p])]) {
    try { run('adb', ['-s', serial, ...a], { timeout: 15_000, throwOnTimeout: false }); } catch { /* bỏ qua lỗi */ }
  }
}

/**
 * Giết cây tiến trình CHẮC CHẮN: `taskkill /T /F` theo pid của cmd, đợi 2s, dò Win32_Process theo CommandLine (needles) rồi giết phần sót;
 * nếu có `serial` thì `adb forward --remove-all` và `am force-stop` driver Maestro (bỏ qua lỗi). Trả {killVerified, leftovers}.
 * killVerified=true khi sau cùng không còn tiến trình khớp needles (và pid gốc đã chết).
 */
export async function killTreeVerified(pid, { needles = [], serial = null, waitMs = 2000 } = {}) {
  killTree(pid);
  await sleepMs(waitMs);
  let left = needles.length ? findProcesses(needles) : [];
  for (const p of left) killTree(p.pid);
  if (left.length) { await sleepMs(500); left = findProcesses(needles); }
  cleanMaestroDriver(serial);
  let alive = false;
  try { process.kill(pid, 0); alive = true; } catch { /* đã chết */ }
  // pid của cmd có thể được tái sử dụng: chỉ tin vào danh sách tiến trình khi có needles
  return { killVerified: left.length === 0 && (needles.length > 0 || !alive), leftovers: left.map((p) => p.pid) };
}

/** Từ args của lệnh maestro suy ra needles để dò tiến trình sót: ['maestro', '--device', serial]. */
export function maestroNeedles(cmd, args = []) {
  const i = args.indexOf('--device');
  return /maestro/i.test(cmd) && i >= 0 ? ['maestro', '--device', String(args[i + 1])] : [];
}

/**
 * Chạy lệnh bất đồng bộ (để snap đo giữa lúc flow đang chạy). Ghi stdout+stderr vào `logFile` (không dùng pipe: tránh
 * nghẽn khi vòng lặp sự kiện bị chặn bởi lệnh đồng bộ). Trả Promise<{code, suspended, suspendedMs, timedOut?, killVerified?}>.
 * opts.timeoutMs (mặc định MAESTRO_TEST_TIMEOUT_MS = 15 phút) tính theo THỜI GIAN CHẠY THỰC = thời gian trôi - suspendedMs (host ngủ không tính).
 * Hết giờ -> killTreeVerified (opts.killNeedles/opts.serial, mặc định suy ra từ args maestro), ghi lý do vào log, code=-1, timedOut=true.
 * opts.heartbeatMs / opts.suspendGapMs: nhịp & ngưỡng phát hiện suspend (mặc định 5s / 60s).
 */
export function runAsync(cmd, args = [], opts = {}) {
  const fd = fs.openSync(opts.logFile, 'w');
  const timeoutMs = opts.timeoutMs ?? MAESTRO_TEST_TIMEOUT_MS;
  const stallLimit = opts.stallMs ?? stallMs();
  const actPaths = [opts.logFile, ...(opts.activityPaths ?? [])];
  return new Promise((resolve) => {
    const c = spawn(cmd, args, { env: qaEnv(opts.env), shell: true, cwd: opts.cwd, stdio: ['ignore', fd, fd], windowsHide: true });
    const mon = createSuspendMonitor({ heartbeatMs: opts.heartbeatMs ?? HEARTBEAT_MS, gapMs: opts.suspendGapMs ?? SUSPEND_GAP_MS });
    const start = Date.now();
    let done = false;
    let killing = false;
    let timer;
    let stallTimer;
    let lastSig = activitySignature(actPaths);
    let lastChange = Date.now();
    let suspAtChange = 0;
    const end = (code, extra = {}) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearInterval(stallTimer);
      mon.stop();
      try { fs.closeSync(fd); } catch { /* đã đóng */ }
      resolve({ code, suspended: mon.suspended, suspendedMs: mon.suspendedMs, ...extra });
    };
    const check = async () => {
      mon.tick(); // tính phần ngủ trước khi so sánh (timer có thể bắn ngay khi thức dậy)
      const active = Date.now() - start - mon.suspendedMs;
      if (done || killing) return;
      if (active < timeoutMs) { timer = setTimeout(check, Math.max(50, timeoutMs - active)); return; }
      killing = true;
      const msg = new QaTimeoutError(cmd, args, timeoutMs).message;
      try { fs.writeSync(fd, `\n${msg} (thời gian chạy thực, trừ ${mon.suspendedMs}ms host ngủ)\n`); } catch { /* fd đã đóng */ }
      const k = await killTreeVerified(c.pid, { needles: opts.killNeedles ?? maestroNeedles(cmd, args), serial: opts.serial ?? (args.includes('--device') ? args[args.indexOf('--device') + 1] : null) });
      try { fs.writeSync(fd, `kill: killVerified=${k.killVerified} leftovers=${k.leftovers.join(',') || '-'}\n`); } catch { /* fd đã đóng */ }
      end(-1, { timedOut: true, killVerified: k.killVerified });
    };
    // Stall watchdog: không có log/ảnh mới (theo thời gian chạy thực, trừ host ngủ) trong stallLimit -> 'stall'.
    const stallCheck = async () => {
      if (done || killing) return;
      mon.tick();
      const sig = activitySignature(actPaths);
      if (sig !== lastSig) { lastSig = sig; lastChange = Date.now(); suspAtChange = mon.suspendedMs; return; }
      const idle = Date.now() - lastChange - (mon.suspendedMs - suspAtChange);
      if (idle < stallLimit) return;
      killing = true;
      try { fs.writeSync(fd, `\nSTALL: không có hoạt động (log/ảnh) trong ${Math.round(idle / 1000)}s (ngưỡng ${Math.round(stallLimit / 1000)}s, trừ ${mon.suspendedMs}ms host ngủ): ${cmd} ${args.join(' ').slice(0, 200)}\n`); } catch { /* fd đã đóng */ }
      const k = await killTreeVerified(c.pid, { needles: opts.killNeedles ?? maestroNeedles(cmd, args), serial: opts.serial ?? (args.includes('--device') ? args[args.indexOf('--device') + 1] : null) });
      try { fs.writeSync(fd, `kill: killVerified=${k.killVerified} leftovers=${k.leftovers.join(',') || '-'}\n`); } catch { /* fd đã đóng */ }
      end(-1, { stalled: true, idleMs: idle, stallMs: stallLimit, killVerified: k.killVerified });
    };
    if (timeoutMs > 0) timer = setTimeout(check, timeoutMs);
    if (stallLimit > 0) {
      stallTimer = setInterval(stallCheck, opts.stallPollMs ?? Math.min(5000, Math.max(50, Math.floor(stallLimit / 4))));
      stallTimer.unref?.();
    }
    c.on('error', () => end(-1));
    c.on('close', (code) => { if (!killing) end(code ?? -1); });
  });
}

/** Danh sách serial thiết bị ở trạng thái "device". */
export function listDevices() {
  const { stdout } = run('adb', ['devices']);
  return stdout.split(/\r?\n/).slice(1).map((l) => l.trim().split(/\s+/)).filter((p) => p[1] === 'device').map((p) => p[0]);
}

/**
 * Phần thuần của pickDevice: tham số/QA_DEVICE > (đúng 1 máy) máy đó. Nhiều máy mà không chỉ định -> lỗi rõ
 * (không rơi về emulator-5554: tránh chạy nhầm máy khi chạy song song nhiều emulator).
 */
export function choosePureDevice(devs, preferred) {
  if (!devs.length) throw new Error('Không có thiết bị adb nào (adb devices rỗng).');
  if (preferred) {
    if (!devs.includes(preferred)) throw new Error(`Thiết bị ${preferred} không có trong: ${devs.join(', ')}`);
    return preferred;
  }
  if (devs.length > 1) throw new Error(`Có ${devs.length} thiết bị (${devs.join(', ')}) mà chưa chỉ định: dùng --device <serial> hoặc QA_DEVICE.`);
  return devs[0];
}

/** Chọn thiết bị: tham số/QA_DEVICE; nếu chỉ có 1 máy thì máy đó; ≥2 máy mà không chỉ định -> lỗi. */
export function pickDevice(preferred = process.env.QA_DEVICE) {
  return choosePureDevice(listDevices(), preferred);
}

export function adb(serial, args, opts = {}) {
  return run('adb', ['-s', serial, ...args], opts);
}

/** Trạng thái adb của thiết bị ('device' = sống; 'offline'/'unknown'/'timeout'...). */
export function deviceState(serial) {
  const r = run('adb', ['-s', serial, 'get-state'], { timeout: 15_000, throwOnTimeout: false });
  if (r.timedOut) return 'timeout';
  return (r.stdout.trim() || r.stderr.trim() || 'unknown').split(/\r?\n/)[0];
}

/** Args adb (sau `adb`) để tắt hộp thoại hệ thống "Viewing full screen / Got it" che màn app. */
export function prepareDeviceArgs(serial) {
  return ['-s', serial, 'shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed'];
}

/** Chuẩn bị máy cho QA (idempotent, bỏ qua mọi lỗi adb, không bao giờ throw). Trả true nếu lệnh chạy thành công. */
export function prepareDevice(serial, runner = run) {
  try {
    const r = runner('adb', prepareDeviceArgs(serial), { timeout: 15_000, throwOnTimeout: false });
    return !!r && r.code === 0 && !r.timedOut;
  } catch {
    return false;
  }
}

const preparedDevices = new Set();

/** Thiết bị còn sống? Nếu không thì chờ lại tối đa waitMs (adb wait-for-device) rồi kiểm lại. */
export function ensureDevice(serial, waitMs = 60_000) {
  let ok = deviceState(serial) === 'device';
  if (!ok) {
    run('adb', ['-s', serial, 'wait-for-device'], { timeout: waitMs, throwOnTimeout: false });
    ok = deviceState(serial) === 'device';
  }
  if (ok && !preparedDevices.has(serial)) {
    // Đặt setting trước, rồi dọn popup "Got it" nếu đã lỡ hiện (kiểm hierarchy, tap đúng nút).
    prepareAfterBoot(serial, { runner: run, prepare: (x) => prepareDevice(x) });
    preparedDevices.add(serial);
  }
  return ok;
}

/** Xoá dữ liệu app (bắt buộc trước mỗi lượt: hết giờ chơi -> màn Rest). */
export function pmClear(serial, appId = APP_ID) {
  return adb(serial, ['shell', 'pm', 'clear', appId]).stdout.trim();
}

/**
 * adb server còn đáp không? Không đáp (timeout) -> kill-server + start-server + chờ máy (chỉ khi HỎNG: restart làm rớt phiên của các máy khác).
 * Lỗi gốc: sau build, maestro báo "Connection timed out: connect" (AndroidDeviceConnection.byId) vì adb server treo. Trả true nếu máy `device`.
 */
export function healAdbServer(serial, runner = run) {
  const probe = runner('adb', ['devices'], { timeout: 10_000, throwOnTimeout: false });
  if (probe.timedOut || probe.code !== 0) {
    runner('adb', ['kill-server'], { timeout: 15_000, throwOnTimeout: false });
    runner('adb', ['start-server'], { timeout: 30_000, throwOnTimeout: false });
  }
  const w = runner('adb', ['-s', serial, 'wait-for-device'], { timeout: 30_000, throwOnTimeout: false });
  return !w.timedOut && w.code === 0;
}

export function install(serial, apkPath) {
  prepareDevice(serial);
  const r = adb(serial, ['install', '-r', apkPath], { timeout: 180_000 });
  if (r.code !== 0 || !/Success/.test(r.stdout)) throw new Error(`adb install lỗi: ${r.stdout}${r.stderr}`);
  prepareDevice(serial);
}

export function uninstall(serial, appId = APP_ID) {
  return adb(serial, ['uninstall', appId]).stdout.trim();
}

/** Chụp màn hình bằng screencap (exec-out, nhị phân), ghi PNG ra outFile. */
export function screencap(serial, outFile) {
  const r = spawnSync('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], { env: qaEnv(), maxBuffer: 64 * 1024 * 1024, shell: true, timeout: ADB_TIMEOUT_MS, killSignal: 'SIGKILL', windowsHide: true });
  if (r.error && r.error.code === 'ETIMEDOUT') throw new QaTimeoutError('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], ADB_TIMEOUT_MS);
  if (r.status !== 0) throw new Error('screencap lỗi');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, r.stdout);
  return outFile;
}

export function getDisplay(serial) {
  const size = (adb(serial, ['shell', 'wm', 'size']).stdout.match(/(?:Override|Physical) size:\s*(\d+x\d+)/g) || []).pop();
  const density = (adb(serial, ['shell', 'wm', 'density']).stdout.match(/(?:Override|Physical) density:\s*(\d+)/g) || []).pop();
  return { size, density };
}

/**
 * Đặt profile màn hình ('a22' = 720x1600 @320dpi, 'native' = mặc định máy).
 * Trả về hàm restore() (không bắt buộc gọi: emulator được phép đổi thoải mái).
 */
export function withDisplayProfile(serial, profile) {
  const restore = () => {
    adb(serial, ['shell', 'wm', 'size', 'reset']);
    adb(serial, ['shell', 'wm', 'density', 'reset']);
  };
  if (profile === 'native') { restore(); return restore; }
  const p = PROFILES[profile];
  if (!p) throw new Error(`Profile không hợp lệ: ${profile} (a22|native)`);
  adb(serial, ['shell', 'wm', 'size', p.size]);
  adb(serial, ['shell', 'wm', 'density', p.density]);
  return restore;
}

/** logcat: xoá trước lượt chạy, sau đó đọc các dòng QA_EVT (log R9-R12). */
export function clearLogcat(serial) {
  adb(serial, ['logcat', '-G', '16M']); // buffer mặc định (256K) tràn trong lượt dài -> mất sự kiện đầu
  adb(serial, ['logcat', '-c']);
}
export function readQaEvents(serial) {
  const pick = (s) => s.split(/\r?\n/).filter((l) => l.includes('QA_EVT'));
  let lines = pick(adb(serial, ['logcat', '-d', '-s', 'ReactNativeJS:*']).stdout);
  // Dự phòng: tag có thể khác (vd 'ReactNative'/'unknown') tuỳ phiên bản RN -> quét toàn bộ buffer.
  if (!lines.length) lines = pick(adb(serial, ['logcat', '-d']).stdout);
  return lines;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  console.log(JSON.stringify({ JAVA_HOME, ANDROID_HOME, MAESTRO_HOME, devices: listDevices() }, null, 2));
}
