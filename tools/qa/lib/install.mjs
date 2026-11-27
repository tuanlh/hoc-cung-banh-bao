// Cài APK lên máy bằng `adb install -r` có timeout riêng + retry (tách khỏi `expo run:android`, vốn treo ở bước "Installing").
// Mọi hàm nhận runner/heal/prepare để test không cần adb thật.

/** Chuỗi adb install thành công? */
export const installSucceeded = (r) => !!r && !r.timedOut && r.code === 0 && /Success/.test(String(r.stdout || ''));

/**
 * Cài với retry. Mỗi lượt: prepare (tắt popup immersive) -> adb install -r (timeout) ; lỗi/timeout -> heal (khởi động lại adb server nếu hỏng,
 * chờ máy) rồi thử lại. Trả {ok, attempts, log[], lastError}. Tổng thời gian <= attempts * timeoutMs (+ heal).
 */
export function installWithRetry({ serial, apk, runner, heal = () => true, prepare = () => {}, attempts = 3, timeoutMs = 120_000, log = () => {} }) {
  const lines = [];
  const note = (m) => { lines.push(m); log(m); };
  let lastError = '';
  for (let n = 1; n <= attempts; n++) {
    try { prepare(serial); } catch { /* bỏ qua */ }
    let r;
    try { r = runner('adb', ['-s', serial, 'install', '-r', apk], { timeout: timeoutMs, throwOnTimeout: false }); } catch (e) { r = { code: -1, stdout: '', stderr: String(e.message || e) }; }
    if (installSucceeded(r)) { note(`adb install OK (lượt ${n}/${attempts})`); return { ok: true, attempts: n, log: lines, lastError: '' }; }
    lastError = r?.timedOut ? `quá ${Math.round(timeoutMs / 1000)}s` : `${String(r?.stdout || '').trim()} ${String(r?.stderr || '').trim()}`.trim() || `code ${r?.code}`;
    note(`adb install LỖI (lượt ${n}/${attempts}): ${lastError}`);
    if (n < attempts) { const healed = heal(serial); note(`  dọn adb/thiết bị: ${healed ? 'máy sống' : 'máy chưa phản hồi'}; thử lại`); }
  }
  return { ok: false, attempts, log: lines, lastError };
}
