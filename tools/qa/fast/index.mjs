// `npm run qa` — QA nhanh (mục tiêu ~5 phút) thay cho lượt Maestro hàng giờ trong vòng làm việc hằng ngày.
//   Lớp 1 (không cần máy, chạy song song): tsc, lint, jest (gồm giả lập chơi hết mọi bài), content:validate, qa:unit.
//   Lớp 2 (song song với lớp 1): build e2e (bỏ qua nếu mã nguồn không đổi), mở 3 AVD, rồi chơi bằng chạm/kéo thật.
// Cờ: --headless (chỉ lớp 1) | --device-only | --only <id,id> | --failed (chạy lại việc FAIL của lượt trước)
//     --avds QA_A,QA_B,QA_C | --variant <n> (đổi bài đại diện) | --rebuild | --keep-emulators
//     --sizes all|<cỡ,cỡ> (chạy bộ việc nhạy bố cục ở nhiều cỡ màn + đổi cỡ giữa lượt, thay cho lượt thường ở cỡ A22)
// Mã thoát: 0 mọi thứ PASS; 1 có FAIL; 2 sai cờ/hạ tầng.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { APP_ID, ANDROID_HOME, BB_ROOT, PROFILES, REPO_ROOT, killTree, qaEnv } from '../env.mjs';
import { makeSheets } from '../sheet.mjs';
import { buildJobs, loadLessons, selectRun, sizeJobs, SIZE_PROFILES } from './plan.mjs';
import { adb, exec, openLogcat, runJob, sh, sleep, ADB } from './device.mjs';
import { sourceHash } from './stamp.mjs';

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const KNOWN = ['--headless', '--device-only', '--only', '--failed', '--avds', '--variant', '--rebuild', '--keep-emulators', '--sizes'];
const unknown = argv.filter((a) => a.startsWith('--') && !KNOWN.includes(a));
if (unknown.length) {
  console.error(`Cờ không hỗ trợ: ${unknown.join(' ')}. Hỗ trợ: ${KNOWN.join(' ')}`);
  process.exit(2);
}

function readPrevious() {
  try { return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.qa-out', 'fast', 'last.json'), 'utf8')); } catch { return undefined; }
}
// Kiểm cờ và chọn việc TRƯỚC khi làm gì: chọn sai thì dừng mã 2, không tạo báo cáo, không đụng last.json.
const baseJobs = buildJobs(loadLessons(REPO_ROOT), { variant: Number(val('--variant', 0)) });
const sizes = has('--sizes') ? (val('--sizes', 'all') === 'all' ? SIZE_PROFILES : val('--sizes', '').split(',')) : undefined;
if (sizes?.some((s) => !SIZE_PROFILES.includes(s))) {
  console.error(`--sizes nhận "all" hoặc danh sách trong: ${SIZE_PROFILES.join(', ')}`);
  process.exit(2);
}
const selection = selectRun(sizes ? sizeJobs(baseJobs, sizes) : baseJobs, {
  headlessOnly: has('--headless'),
  deviceOnly: has('--device-only'),
  only: has('--only') ? val('--only', '') : undefined,
  failed: has('--failed'),
  previous: has('--failed') ? readPrevious() : undefined,
});
if (selection.error) {
  console.error(selection.error);
  process.exit(2);
}

/** Trần cả lượt: quá là bất thường (mục tiêu ~5 phút; lượt nhiều cỡ màn nhiều việc gấp ba), dừng và điều tra. */
const RUN_CAP_MS = (Number(process.env.QA_FAST_CAP_MIN) || (sizes ? 20 : 12)) * 60_000;
const T0 = Date.now();
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const base = path.join(REPO_ROOT, '.qa-out', 'fast');
const outDir = path.join(base, stamp);
fs.mkdirSync(outDir, { recursive: true });
const el = () => `${Math.floor((Date.now() - T0) / 60000)}:${String(Math.floor(((Date.now() - T0) / 1000) % 60)).padStart(2, '0')}`;
const say = (m) => console.log(`[${el()}] ${m}`);

const children = new Set();
const startedEmulators = new Set();
const results = [];
const timings = {};

/** Lệnh con có trần riêng, log ra file; trả {ok, seconds, tail}. */
function step(name, command, timeoutMs) {
  const t = Date.now();
  const logFile = path.join(outDir, `${name}.log`);
  const fd = fs.openSync(logFile, 'w');
  return new Promise((resolve) => {
    const c = spawn(command, { cwd: REPO_ROOT, env: qaEnv(), shell: true, windowsHide: true, stdio: ['ignore', fd, fd] });
    children.add(c);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      killTree(c.pid);
    }, timeoutMs);
    c.on('close', (code) => {
      clearTimeout(timer);
      children.delete(c);
      fs.closeSync(fd);
      const seconds = +((Date.now() - t) / 1000).toFixed(1);
      timings[name] = seconds;
      const ok = code === 0 && !timedOut;
      const tail = fs.readFileSync(logFile, 'utf8').split(/\r?\n/).slice(-40).join('\n');
      say(`${ok ? 'PASS' : 'FAIL'} ${name} (${seconds}s${timedOut ? ', quá trần' : ''})${ok ? '' : ` — xem ${logFile}`}`);
      results.push({ id: name, status: ok ? 'pass' : 'fail', seconds, reasons: ok ? [] : [timedOut ? `quá trần ${timeoutMs / 1000}s` : `exit ${code}`], tail: ok ? undefined : tail, shots: [] });
      resolve({ ok });
    });
  });
}

const HEADLESS_STEPS = {
  typecheck: ['npx tsc --noEmit', 240_000],
  lint: ['npm run lint --silent', 240_000],
  jest: ['npx jest --silent', 300_000],
  content: ['npm run content:validate --silent', 180_000],
  'qa-unit': ['npm run qa:unit --silent', 240_000],
};
const headless = () => Promise.all(selection.headless.map((id) => step(id, ...HEADLESS_STEPS[id])));

/* ---------- Thiết bị ---------- */

async function runningAvds() {
  const r = await exec(ADB, ['devices']);
  const serials = r.stdout.toString().split(/\r?\n/).slice(1).map((l) => l.split(/\s+/)).filter((p) => p[1] === 'device' && p[0].startsWith('emulator-')).map((p) => p[0]);
  const map = new Map();
  await Promise.all(serials.map(async (s) => {
    const n = await adb(s, ['emu', 'avd', 'name'], { timeoutMs: 10_000 });
    map.set(n.stdout.toString().split(/\r?\n/)[0].trim(), s);
  }));
  return map;
}

/** Boot bình thường 27–40 giây. */
const BOOT_STUCK_MS = 90_000;
const BOOT_CAP_MS = 200_000;

/** Dùng lại AVD đang chạy; mở thêm AVD còn thiếu (read-only, không snapshot). */
async function bootDevices(avds) {
  const running = await runningAvds();
  const used = new Set(running.values());
  let port = 5554;
  const launch = (avd, serial, attempt) => {
    const fd = fs.openSync(path.join(outDir, `avd-${avd}${attempt > 1 ? `-${attempt}` : ''}.log`), 'w');
    const c = spawn(path.join(ANDROID_HOME, 'emulator', 'emulator.exe'), ['-avd', avd, '-port', serial.split('-')[1], '-no-snapshot', '-no-boot-anim', '-no-audio', '-read-only'], { env: qaEnv(), detached: true, windowsHide: true, stdio: ['ignore', fd, fd] });
    c.unref();
    return c.pid;
  };
  const jobs = avds.map((avd) => {
    if (running.has(avd)) return { avd, serial: running.get(avd), owned: false };
    while (used.has(`emulator-${port}`)) port += 2;
    const serial = `emulator-${port}`;
    used.add(serial);
    const pid = launch(avd, serial, 1);
    startedEmulators.add(serial);
    return { avd, serial, owned: true, pid };
  });
  const t = Date.now();
  const ready = await Promise.all(jobs.map(async (d) => {
    let relaunched = false;
    while (Date.now() - t < BOOT_CAP_MS) {
      const r = await sh(d.serial, 'getprop sys.boot_completed', { timeoutMs: 8_000 });
      if (r.text.trim() === '1') return d;
      // Thỉnh thoảng (mở nhiều máy cùng lúc) QEMU đứng ngay sau bước khởi tạo WHPX và không bao giờ chạy: mở lại một lần.
      if (d.owned && !relaunched && Date.now() - t > BOOT_STUCK_MS) {
        relaunched = true;
        say(`boot ${d.avd} (${d.serial}) quá ${BOOT_STUCK_MS / 1000}s — tắt và mở lại`);
        killTree(d.pid);
        await sleep(5000);
        d.pid = launch(d.avd, d.serial, 2);
      }
      await sleep(2000);
    }
    say(`FAIL boot ${d.avd} (${d.serial}) quá ${BOOT_CAP_MS / 1000}s — xem avd-${d.avd}*.log`);
    if (d.owned) killTree(d.pid); // máy treo không nghe `adb emu kill`: tắt hẳn tiến trình mình đã mở
    return undefined;
  }));
  timings.boot = +((Date.now() - t) / 1000).toFixed(1);
  return ready.filter(Boolean);
}

async function prepare(d, apk, apkMd5) {
  await sh(d.serial, 'settings put secure immersive_mode_confirmations confirmed');
  const { size, density } = PROFILES.a22;
  await sh(d.serial, `wm size ${size}; wm density ${density}; settings put global window_animation_scale 0; settings put global transition_animation_scale 0; svc power stayon true; input keyevent KEYCODE_WAKEUP`);
  const have = await sh(d.serial, `p=$(pm path ${APP_ID} | head -1 | cut -d: -f2); [ -n "$p" ] && md5sum $p`, { timeoutMs: 30_000 });
  if (!have.text.includes(apkMd5)) {
    for (let i = 1; ; i++) {
      const r = await adb(d.serial, ['install', '-r', apk], { timeoutMs: 120_000 });
      if (/Success/.test(r.stdout.toString())) break;
      if (/INSTALL_FAILED_UPDATE_INCOMPATIBLE/.test(r.stderr + r.stdout)) await adb(d.serial, ['uninstall', APP_ID], { timeoutMs: 60_000 });
      if (i >= 3) throw new Error(`cài APK lên ${d.serial} lỗi: ${(r.stdout + r.stderr).slice(-300)}`);
      await sleep(3000);
    }
  }
}

async function restore(d) {
  if (d.owned && !has('--keep-emulators')) {
    await adb(d.serial, ['emu', 'kill'], { timeoutMs: 15_000 });
    startedEmulators.delete(d.serial);
  } else {
    await sh(d.serial, `am force-stop ${APP_ID}; wm size reset; wm density reset; wm user-rotation free; settings put global window_animation_scale 1; settings put global transition_animation_scale 1`);
  }
}

/** Build e2e chỉ khi mã nguồn/asset đổi so với APK đã build. Trả {apk, md5}. */
async function ensureApk() {
  const apk = path.join(BB_ROOT, 'apk', 'app-e2e.apk');
  const stampFile = path.join(base, 'apk-stamp.json');
  const src = sourceHash(REPO_ROOT);
  const md5 = () => crypto.createHash('md5').update(fs.readFileSync(apk)).digest('hex');
  let old;
  try { old = JSON.parse(fs.readFileSync(stampFile, 'utf8')); } catch { old = undefined; }
  if (!has('--rebuild') && old && old.source === src && fs.existsSync(apk) && md5() === old.apk) {
    say('build e2e: mã nguồn không đổi, dùng lại APK');
    timings['build-e2e'] = 0;
    return { apk, md5: old.apk };
  }
  const { ok } = await step('build-e2e', 'node tools/qa/build.mjs --flavor e2e --fast --no-content --no-install', 9 * 60_000);
  if (!ok) return undefined;
  const sum = md5();
  fs.writeFileSync(stampFile, JSON.stringify({ source: src, apk: sum, at: new Date().toISOString() }));
  return { apk, md5: sum };
}

const warnings = [];
const isDevice = async (serial) => (await adb(serial, ['get-state'], { timeoutMs: 8_000 })).stdout.toString().trim() === 'device';
/** Chỉ coi là mất máy khi hai lần hỏi cách nhau đều không thấy: adb chậm nhất thời không được biến lỗi thật thành "chạy lại". */
const isAlive = async (serial) => (await isDevice(serial)) || (await sleep(5000), isDevice(serial));

async function deviceTour() {
  const { jobs } = selection;
  const avds = val('--avds', 'QA_A,QA_B,QA_C').split(',');
  const booting = bootDevices(avds);
  const [devices, built] = await Promise.all([booting, ensureApk()]);
  const fail = (reason) => results.push({ id: 'device-tour', status: 'fail', seconds: 0, reasons: [reason], shots: [] });
  if (!devices.length) return fail('không máy nào khởi động được');
  if (!built) return fail('không có APK e2e để chạy');
  if (devices.length < avds.length) fail(`chỉ ${devices.length}/${avds.length} máy khởi động được`);

  const queue = [...jobs];
  const total = queue.length;
  let done = 0;
  const t = Date.now();
  await Promise.all(devices.map(async (d) => {
    let log;
    try {
      await prepare(d, built.apk, built.md5);
      log = openLogcat(d.serial, path.join(outDir, `logcat-${d.avd}.log`));
      await sleep(500);
      let job;
      while ((job = queue.shift()) && Date.now() - T0 < RUN_CAP_MS) {
        const r = await runJob(d.serial, log, job, outDir);
        r.info.avd = d.avd;
        // Máy chết giữa chừng (vd driver đồ hoạ làm sập qemu): trả việc cho máy còn lại, không FAIL dây chuyền.
        if (r.status === 'fail' && !(await isAlive(d.serial))) {
          queue.unshift(job);
          warnings.push(`mất máy ${d.avd} (${d.serial}) khi đang chạy ${job.id}; việc được chuyển sang máy khác — xem avd-${d.avd}.log và Event Viewer`);
          say(`CẢNH BÁO hạ tầng: ${warnings.at(-1)}`);
          break;
        }
        results.push(r);
        done++;
        say(`${r.status.toUpperCase()} ${r.id} (${r.seconds}s, ${d.avd}) ${done}/${total}${r.reasons.length ? `\n    - ${r.reasons.slice(0, 4).join('\n    - ')}` : ''}`);
      }
    } catch (e) {
      fail(`${d.avd}: ${e.message}`);
    } finally {
      log?.close();
      await restore(d);
    }
  }));
  for (const j of queue) results.push({ id: j.id, status: 'fail', seconds: 0, reasons: ['chưa chạy (hết trần cả lượt hoặc mất máy)'], shots: [] });
  timings['device-tour'] = +((Date.now() - t) / 1000).toFixed(1);
}

async function report() {
  // Lượt bị cắt ngang (quá trần): việc đã chọn mà chưa có kết quả phải tính FAIL, để báo cáo không ghi PASS và --failed chạy lại.
  const finished = new Set(results.map((r) => r.id));
  for (const id of ['content-build', ...selection.headless, ...selection.jobs.map((j) => j.id)]) {
    if (!finished.has(id)) results.push({ id, status: 'fail', seconds: 0, reasons: ['chưa chạy xong'], shots: [] });
  }
  const failed = results.filter((r) => r.status === 'fail');
  const shots = results.flatMap((r) => r.shots).sort();
  const sheets = shots.length ? await makeSheets(shots, path.join(outDir, 'sheets'), 'sheet', { format: 'jpeg', thumbW: 640, cols: 3 }) : [];
  const total = +((Date.now() - T0) / 1000).toFixed(1);
  const summary = { at: stamp, seconds: total, pass: results.length - failed.length, fail: failed.length, timings, sheets, results };
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(summary, null, 2));
  // Chạy một phần (--headless, --only) không ghi đè danh sách FAIL dùng cho --failed.
  if (selection.saveLast) fs.writeFileSync(path.join(base, 'last.json'), JSON.stringify(summary));
  const md = [
    `# QA nhanh ${stamp}`, '',
    `**${failed.length ? 'FAIL' : 'PASS'}** — ${summary.pass} đạt, ${summary.fail} lỗi, ${Math.floor(total / 60)} phút ${Math.round(total % 60)} giây`, '',
    '| Việc | Kết quả | Giây | Lý do |', '|---|---|---|---|',
    ...results.map((r) => `| ${r.id} | ${r.status} | ${r.seconds} | ${r.reasons.join('; ').replace(/\|/g, '\\|')} |`),
    ...(warnings.length ? ['', '**Cảnh báo hạ tầng:**', ...warnings.map((w) => `- ${w}`)] : []),
    '', `Ảnh để xem bằng mắt: ${sheets.map((s) => path.relative(outDir, s)).join(', ') || '(không có)'}`,
    `Thời gian từng phần (giây): ${JSON.stringify(timings)}`,
  ];
  fs.writeFileSync(path.join(outDir, 'report.md'), `${md.join('\n')}\n`);
  say(`${failed.length ? 'FAIL' : 'PASS'}: ${summary.pass} đạt, ${summary.fail} lỗi trong ${total}s — ${path.join(outDir, 'report.md')}`);
  return failed.length;
}

async function cleanup() {
  for (const c of children) killTree(c.pid);
  if (!has('--keep-emulators')) for (const s of startedEmulators) await adb(s, ['emu', 'kill'], { timeoutMs: 15_000 });
}

const watchdog = setTimeout(async () => {
  console.error(`QUÁ TRẦN cả lượt (${RUN_CAP_MS / 60000} phút): dừng. Điều tra rồi chạy tiếp bằng --failed.`);
  await cleanup();
  await report();
  process.exit(1);
}, RUN_CAP_MS + 60_000);
process.on('SIGINT', async () => { await cleanup(); process.exit(130); });

let code = 2;
try {
  // Sinh nội dung trước, một lần: tránh việc build ghi lại file generated trong lúc tsc/jest đang đọc.
  const { ok } = await step('content-build', 'npm run content:build --silent', 180_000);
  if (ok) await Promise.all([headless(), selection.jobs.length ? deviceTour() : null]);
  code = (await report()) ? 1 : 0;
} catch (e) {
  console.error(e);
} finally {
  clearTimeout(watchdog);
  await cleanup();
}
process.exit(code);
