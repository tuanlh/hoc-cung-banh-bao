// Khởi động AVD cho QA + chuẩn bị máy ngay khi boot xong (trước khi cài/mở app). Phần thuần/inject runner để test được.
// Bẫy đã gặp: (1) hộp thoại "Viewing full screen / Got it" hiện nếu đặt immersive_mode_confirmations SAU khi app đã chạy;
// (2) AVD load snapshot default_boot bị crash (opengl32sw) -> luôn -no-snapshot-load, crash thì thử lại -no-snapshot.

/** Args cho `emulator`. attempt 1: -no-snapshot-load (không nạp snapshot hỏng); attempt >=2: -no-snapshot (không nạp, không lưu). */
export function emulatorArgs(avd, { port = null, attempt = 1, extra = [] } = {}) {
  if (!avd) throw new Error('Thiếu tên AVD');
  return ['-avd', avd, ...(attempt >= 2 ? ['-no-snapshot'] : ['-no-snapshot-load']), '-no-boot-anim', ...(port ? ['-port', String(port)] : []), ...extra];
}

/** Log emulator cho thấy crash khi boot (nên thử lại không snapshot)? */
export function isBootCrash(logText) {
  return /opengl32sw|emulator.*crash|FATAL|access violation|Crashing|exit code 0xc0000005/i.test(String(logText || ''));
}

/** adb shell getprop sys.boot_completed = 1? */
export const isBootCompleted = (stdout) => String(stdout || '').trim() === '1';

/** Đợi boot xong (sys.boot_completed=1) tối đa timeoutMs; trả {ok, waitedMs}. sleep/now inject được. */
export async function waitBootCompleted(serial, { runner, timeoutMs = 240_000, pollMs = 3000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now } = {}) {
  const t0 = now();
  while (now() - t0 < timeoutMs) {
    try {
      const r = runner('adb', ['-s', serial, 'shell', 'getprop', 'sys.boot_completed'], { timeout: 10_000, throwOnTimeout: false });
      if (r && !r.timedOut && r.code === 0 && isBootCompleted(r.stdout)) return { ok: true, waitedMs: now() - t0 };
    } catch { /* adb chưa sẵn sàng */ }
    await sleep(pollMs);
  }
  return { ok: false, waitedMs: now() - t0 };
}

/** Tìm hộp thoại "Got it" trong uiautomator XML; trả {x,y} tâm nút hoặc null. */
export function findGotIt(xml) {
  const s = String(xml || '');
  for (const m of s.matchAll(/<node\b[^>]*>/g)) {
    const node = m[0];
    if (!/text="Got it"/i.test(node) && !/text="Đã hiểu"/i.test(node)) continue;
    const b = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
    if (b) return { x: Math.round((+b[1] + +b[3]) / 2), y: Math.round((+b[2] + +b[4]) / 2) };
  }
  return null;
}

/** Tắt popup "Got it" nếu đang hiện (kiểm hierarchy trước, tap đúng nút). Không throw. Trả 'none' | 'dismissed' | 'error'. */
export function dismissImmersivePopup(serial, runner) {
  try {
    const d = runner('adb', ['-s', serial, 'shell', 'uiautomator', 'dump', '/sdcard/qa-popup.xml'], { timeout: 20_000, throwOnTimeout: false });
    if (!d || d.timedOut || d.code !== 0) return 'error';
    const c = runner('adb', ['-s', serial, 'shell', 'cat', '/sdcard/qa-popup.xml'], { timeout: 15_000, throwOnTimeout: false });
    const pos = findGotIt(c?.stdout);
    if (!pos) return 'none';
    runner('adb', ['-s', serial, 'shell', 'input', 'tap', String(pos.x), String(pos.y)], { timeout: 10_000, throwOnTimeout: false });
    return 'dismissed';
  } catch {
    return 'error';
  }
}

/**
 * Chuẩn bị thiết bị ngay sau boot: đặt setting TRƯỚC (prepare), rồi dọn popup nếu đã lỡ hiện. Thứ tự gọi để test.
 * deps: {runner, prepare(serial)}.
 */
export function prepareAfterBoot(serial, { runner, prepare }) {
  const set = prepare(serial);
  const popup = dismissImmersivePopup(serial, runner);
  return { settingSet: !!set, popup };
}

/**
 * Khởi động AVD có retry: spawnFn(args) -> {serial, exited: Promise<{code, log}>}; attempt 1 -no-snapshot-load, nếu emulator thoát sớm/boot timeout
 * thì attempt 2 -no-snapshot. Trả {ok, serial, attempt, reason}. Không tự kill (CLI lo).
 */
export async function startAvdWithRetry({ avd, port, spawnFn, waitBoot, prepare, attempts = 2, log = () => {} }) {
  let reason = '';
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const args = emulatorArgs(avd, { port, attempt });
    log(`emulator ${args.join(' ')}`);
    const h = spawnFn(args);
    const early = h.exited.then((e) => ({ exited: true, ...e }));
    const boot = waitBoot(h.serial).then((b) => ({ exited: false, ...b }));
    const res = await Promise.race([early, boot]);
    if (!res.exited && res.ok) { prepare(h.serial); return { ok: true, serial: h.serial, attempt, reason: '' }; }
    reason = res.exited ? `emulator thoát sớm (code ${res.code})${isBootCrash(res.log) ? ' [crash boot]' : ''}` : 'boot quá hạn';
    log(`attempt ${attempt} lỗi: ${reason}`);
    try { h.kill?.(); } catch { /* đã chết */ }
  }
  return { ok: false, serial: null, attempt: attempts, reason };
}
