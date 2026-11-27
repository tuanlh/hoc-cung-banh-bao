// Thu bằng chứng khi một lượt kịch bản lỗi (trước mỗi retry/FAIL): ảnh, UI dump, logcat, crash, exit-info, focus, maestro.log.
import fs from 'node:fs';
import path from 'node:path';
import { adb as adbDefault, screencap as screencapDefault, APP_ID } from '../env.mjs';

/** Dòng mCurrentFocus / mFocusedApp từ `dumpsys window`. Trả chuỗi (có thể rỗng). */
export function extractFocus(dumpsysWindow) {
  return String(dumpsysWindow || '').split(/\r?\n/).filter((l) => /mCurrentFocus|mFocusedApp/.test(l)).map((l) => l.trim()).join('\n');
}

/** Gói đang foreground từ mCurrentFocus (vd 'com.banhbao.hoccung' hoặc launcher); null nếu không đọc được. */
export function foregroundPackage(focusText) {
  const m = /mCurrentFocus=Window\{[^}]*?\s([\w.]+)\/[\w.$]+\}/.exec(String(focusText || ''));
  if (m) return m[1];
  const m2 = /mCurrentFocus=Window\{[^}]*?\s([\w.]+)\}/.exec(String(focusText || ''));
  return m2 ? m2[1] : null;
}

/**
 * Thu bằng chứng vào `dir` (tạo nếu chưa có). Mỗi bước độc lập, lỗi một bước không chặn bước khác.
 * Tệp: screen.png, ui.xml, logcat.txt, logcat-crash.txt, exit-info.txt, focus.txt, maestro.log (chép từ opts.logFiles: [{src, name}]).
 * opts.adbFn/opts.screencapFn tiêm được để test. Trả {dir, files:[tên], errors:{}, focus, foreground}.
 */
export function captureFailureEvidence(serial, dir, opts = {}) {
  const adb = opts.adbFn ?? adbDefault;
  const screencap = opts.screencapFn ?? screencapDefault;
  const appId = opts.appId ?? APP_ID;
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  const errors = {};
  const step = (name, fn) => {
    try { if (fn() !== false) files.push(name); } catch (e) { errors[name] = String(e?.message || e).slice(0, 300); }
  };
  const save = (name, text) => { fs.writeFileSync(path.join(dir, name), String(text ?? '')); };
  const opt = { timeout: 30_000, throwOnTimeout: false };
  step('screen.png', () => { screencap(serial, path.join(dir, 'screen.png')); });
  step('ui.xml', () => {
    adb(serial, ['shell', 'uiautomator', 'dump', '/sdcard/qa-evidence-ui.xml'], opt);
    const r = adb(serial, ['exec-out', 'cat', '/sdcard/qa-evidence-ui.xml'], opt);
    save('ui.xml', r.stdout || r.stderr);
  });
  step('logcat.txt', () => { save('logcat.txt', adb(serial, ['logcat', '-d', '-t', '2000'], opt).stdout); });
  step('logcat-crash.txt', () => { save('logcat-crash.txt', adb(serial, ['logcat', '-b', 'crash', '-d'], opt).stdout); });
  step('exit-info.txt', () => { const r = adb(serial, ['shell', 'dumpsys', 'activity', 'exit-info', appId], opt); save('exit-info.txt', r.stdout || r.stderr); });
  let focus = '';
  step('focus.txt', () => { const r = adb(serial, ['shell', 'dumpsys', 'window'], opt); focus = extractFocus(r.stdout); save('focus.txt', focus); });
  for (const lf of opts.logFiles ?? []) {
    const { src, name } = typeof lf === 'string' ? { src: lf, name: path.basename(lf) } : lf;
    step(name, () => { if (!fs.existsSync(src)) return false; fs.copyFileSync(src, path.join(dir, name)); });
  }
  return { dir, files, errors, focus, foreground: foregroundPackage(focus) };
}
