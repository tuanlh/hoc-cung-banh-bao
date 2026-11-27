// Khởi động/đóng AVD cho QA: node tools/qa/avd.mjs start <AVD> [--port 5554] [--boot-timeout-min 5] | stop <serial>
// start: emulator -no-snapshot-load (crash/boot quá hạn -> thử lại -no-snapshot), đợi sys.boot_completed (trần cứng), đặt
// immersive_mode_confirmations=confirmed NGAY khi boot xong rồi dọn popup "Got it" nếu đã lỡ hiện. Mã thoát: 0 OK; 1 lỗi; 2 sai cờ.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { REPO_ROOT, ANDROID_HOME, qaEnv, run, prepareDevice } from './env.mjs';
import { startAvdWithRetry, waitBootCompleted, prepareAfterBoot } from './lib/avd.mjs';

const [cmd, name, ...rest] = process.argv.slice(2);
const val = (f, d) => { const i = rest.indexOf(f); return i >= 0 ? rest[i + 1] : d; };

if (cmd === 'stop' && name) {
  const r = run('adb', ['-s', name, 'emu', 'kill'], { timeout: 20_000, throwOnTimeout: false });
  console.log(`adb emu kill ${name}: code ${r.code}. Kiểm tra bằng 'adb devices'.`);
  process.exit(0);
}
if (cmd !== 'start' || !name) { console.error('Dùng: node tools/qa/avd.mjs start <AVD> [--port 5554] [--boot-timeout-min 5] | stop <serial>'); process.exit(2); }

const port = Number(val('--port', 5554));
const bootMs = Math.max(1, Number(val('--boot-timeout-min', 5))) * 60_000;
const serial = `emulator-${port}`;
const outDir = path.join(REPO_ROOT, '.qa-out');
fs.mkdirSync(outDir, { recursive: true });
const exe = path.join(ANDROID_HOME, 'emulator', 'emulator.exe');

const res = await startAvdWithRetry({
  avd: name, port, log: (m) => console.log(m),
  spawnFn: (args) => {
    const logFile = path.join(outDir, `avd-${name}-${Date.now()}.log`);
    const fd = fs.openSync(logFile, 'a');
    const c = spawn(exe, args, { env: qaEnv(), detached: true, windowsHide: true, stdio: ['ignore', fd, fd] });
    const exited = new Promise((resolve) => c.on('exit', (code) => { let log = ''; try { log = fs.readFileSync(logFile, 'utf8'); } catch { /* chưa có */ } resolve({ code, log }); }));
    c.unref();
    return { serial, exited, kill: () => run('adb', ['-s', serial, 'emu', 'kill'], { timeout: 15_000, throwOnTimeout: false }) };
  },
  waitBoot: (s) => waitBootCompleted(s, { runner: run, timeoutMs: bootMs }),
  prepare: (s) => { const r = prepareAfterBoot(s, { runner: run, prepare: (x) => prepareDevice(x) }); console.log(`prepare ${s}: setting=${r.settingSet} popup=${r.popup}`); return r; },
});
console.log(res.ok ? `AVD ${name} sẵn sàng: ${res.serial} (attempt ${res.attempt})` : `AVD ${name} KHÔNG khởi động được: ${res.reason}`);
process.exit(res.ok ? 0 : 1);
