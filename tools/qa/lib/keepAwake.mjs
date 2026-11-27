// Giữ máy Windows không NGỦ (S3) trong lúc chạy wave dài: một tiến trình PowerShell con gọi
// SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED) rồi chờ stdin; stdin đóng (hoặc cha chết) -> tự thoát, hệ thống trở lại bình thường.
// KHÔNG đổi powercfg. Tắt: cờ --no-keep-awake hoặc env QA_KEEP_AWAKE=0.
import { spawn } from 'node:child_process';

export const ES_CONTINUOUS = 0x80000000;
export const ES_SYSTEM_REQUIRED = 0x00000001;

/** Script PowerShell: đặt trạng thái, chặn đọc stdin tới EOF, rồi trả về ES_CONTINUOUS. (Cùng thread giữ trạng thái.) */
export const KEEP_AWAKE_SCRIPT = [
  "Add-Type -Namespace Qa -Name Pwr -MemberDefinition '[System.Runtime.InteropServices.DllImport(\"kernel32.dll\")] public static extern uint SetThreadExecutionState(uint f);'",
  '[void][Qa.Pwr]::SetThreadExecutionState([uint32]2147483649)',
  "[Console]::Out.WriteLine('QA_KEEP_AWAKE_ON'); [Console]::Out.Flush()",
  'while ([Console]::In.ReadLine() -ne $null) { }',
  '[void][Qa.Pwr]::SetThreadExecutionState([uint32]2147483648)',
].join('; ');

/** Có bật keep-awake không? argv chứa --no-keep-awake hoặc env QA_KEEP_AWAKE=0/false/off -> tắt. Chỉ có tác dụng trên Windows. */
export function keepAwakeEnabled(argv = process.argv.slice(2), env = process.env, platform = process.platform) {
  if (platform !== 'win32') return false;
  if (argv.includes('--no-keep-awake')) return false;
  return !/^(0|false|off|no)$/i.test(String(env.QA_KEEP_AWAKE ?? '1'));
}

/**
 * Bật keep-awake. Trả {active, pid, stop()}; stop() đóng stdin để tiến trình con thoát (idempotent).
 * Lỗi spawn -> active=false (không làm hỏng wave, chỉ cảnh báo).
 */
export function startKeepAwake({ enabled = keepAwakeEnabled(), log = (m) => console.log(m) } = {}) {
  const off = { active: false, pid: null, stop() {} };
  if (!enabled) return off;
  let c;
  try {
    c = spawn('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', KEEP_AWAKE_SCRIPT], { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true });
  } catch (e) {
    log(`keep-awake: không bật được (${e.message})`);
    return off;
  }
  c.on('error', () => { /* bỏ qua: không có powershell */ });
  c.unref?.();
  c.stdin.unref?.();
  c.stdin.on('error', () => { /* EPIPE khi con đã thoát */ });
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    try { c.stdin.end(); } catch { /* đã đóng */ }
  };
  process.once('exit', stop);
  log('keep-awake: bật (SetThreadExecutionState ES_SYSTEM_REQUIRED), tắt bằng --no-keep-awake / QA_KEEP_AWAKE=0');
  return { active: true, pid: c.pid, stop, exited: new Promise((r) => c.once('exit', r)) };
}
