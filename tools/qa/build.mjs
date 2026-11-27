// Build Android trong C:\bb (T143). --flavor dev|e2e|release  [--dry-run] [--no-sync] [--keep-cache] [--help]
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { REPO_ROOT, BB_ROOT, run, qaEnv, killTree, prepareDevice, healAdbServer } from './env.mjs';
import { planDepsInstall, writeDepsStamp, NPM_INSTALL_ARGS } from './lib/bb-deps.mjs';
import { installWithRetry } from './lib/install.mjs';
import {
  resolveBuildTimeoutMin, buildExitCode, createTailBuffer, parseAdbDevices, formatDiagnosis,
  longestPathUnder, listBuildProcesses, diskFreeGbOf, BUILD_TIMEOUT_EXIT,
} from './lib/build-diagnosis.mjs';
import { resolveTeacherCallFlag } from './lib/teacher-call-flag.mjs';
import { planPrebuild, applyNativeTweaks, writeNativeStamp } from './lib/native-project.mjs';

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const val = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };

if (has('--help') || has('-h')) {
  console.log(`Dùng: node tools/qa/build.mjs --flavor dev|e2e|release [--dry-run] [--no-sync] [--no-content] [--fast] [--keep-cache] [--device <serial>]
  dev      bản debug (Metro/cleartext), cài đè release cùng chữ ký
  e2e      bản release + EXPO_PUBLIC_E2E=1 (bật deep link/testID chế độ QA)
  release  bản release thường
Build trong ${BB_ROOT}; chạy tools/qa/sync-bb.ps1 trước (trừ --no-sync).
Trước build xoá cache gradle (generated/res, outputs, intermediates/{merged_res,packaged_res,res,assets}) trừ khi --keep-cache
(không xoá thì Gradle coi bundle up-to-date, đổi EXPO_PUBLIC_E2E không build lại JS).
Các pha: validate/content -> sync -> deps (npm install --no-save --ignore-scripts trong ${BB_ROOT} nếu package*.json đổi/thiếu gói) -> gradle (gradlew app:assemble<Variant>, KHÔNG qua expo run:android) -> chép APK ${BB_ROOT}/apk/app-<flavor>.apk -> adb install -r (timeout 120s x 3 lượt, tự heal adb server).
In kích thước APK + md5 bundle.
Không có --device: cần đúng 1 thiết bị adb (0 hoặc >1 -> exit 2). Ghi log vào .qa-out/build-log.jsonl (kèm thời gian từng giai đoạn sync/clean/gradle)
TRẦN BUILD: tối đa ${resolveBuildTimeoutMin()} phút CHO TỪNG PHA (validate/content, sync, deps, gradle, install; env QA_BUILD_TIMEOUT_MIN, mặc định 7). Quá trần = bất thường: kill cả cây tiến trình,
  thu chẩn đoán (40 dòng cuối log, tiến trình java/node/ninja/cmake/gradle còn sống, đĩa trống, adb devices, đường dẫn dài nhất dưới ${BB_ROOT}\\android,
  thời gian từng giai đoạn, gợi ý nguyên nhân) in ra + ghi .qa-out/build-diagnosis-<ts>.txt, rồi exit ${BUILD_TIMEOUT_EXIT}. Phải điều tra nguyên nhân và sửa, KHÔNG tăng trần cho qua.
Mã thoát: 0 OK; 2 sai cờ/thiết bị; ${BUILD_TIMEOUT_EXIT} quá trần; khác = mã lỗi của lệnh con.`);
  process.exit(0);
}

const flavor = val('--flavor', 'release');
if (!['dev', 'e2e', 'release'].includes(flavor)) { console.error(`flavor không hợp lệ: ${flavor}`); process.exit(2); }
const dry = has('--dry-run');
const variant = flavor === 'dev' ? 'debug' : 'release';
const tcFlag = resolveTeacherCallFlag(flavor, process.env.TEACHER_CALL_ASSETS);
if (tcFlag.error) { console.error(tcFlag.error); process.exit(2); }
// release ép full, dev/e2e mặc định stub (giữ trần build 7 phút); content:build + sync-bb đọc cùng cờ này.
const env = { EXPO_PUBLIC_E2E: flavor === 'e2e' ? '1' : '', TEACHER_CALL_ASSETS: tcFlag.mode };
const buildDir = path.join(BB_ROOT, 'android', 'app', 'build');
const cacheDirs = ['generated/res', 'outputs', 'intermediates/merged_res', 'intermediates/packaged_res', 'intermediates/res', 'intermediates/assets']
  .map((d) => path.join(buildDir, ...d.split('/')));

let device = val('--device');
if (!device && !dry && !has('--no-install')) {
  const r = run('adb', ['devices']);
  const devs = r.stdout.split(/\r?\n/).slice(1).map((l) => l.trim().split(/\s+/)).filter((p) => p[0]);
  const ok = devs.filter((p) => p[1] === 'device').map((p) => p[0]);
  if (ok.length !== 1) {
    console.error(`Cần đúng 1 thiết bị 'device' hoặc truyền --device <serial>; hiện có ${ok.length}. adb devices:`);
    for (const p of devs) console.error(`  ${p[0]} ${p[1]}`);
    if (!devs.length) console.error('  (không có thiết bị)');
    process.exit(2);
  }
  device = ok[0];
}
// KHÔNG dùng `expo run:android` (nó tự cài APK và treo ở "Installing"; cờ --no-install của nó chỉ bỏ cài gói npm, không bỏ cài APK).
// Gọi thẳng Gradle giống expo (assemble<Variant> -x lint -x test --configure-on-demand); expo chỉ ép ABI máy cho debug, release build mọi ABI.
const gradleArgs = [`app:assemble${variant === 'debug' ? 'Debug' : 'Release'}`, '-x', 'lint', '-x', 'test', '--configure-on-demand'];
if (variant === 'debug' && device) {
  const abi = run('adb', ['-s', device, 'shell', 'getprop', 'ro.product.cpu.abi'], { timeout: 15_000, throwOnTimeout: false }).stdout.trim();
  if (/^(arm64-v8a|armeabi-v7a|x86|x86_64)$/.test(abi)) gradleArgs.push(`-PreactNativeArchitectures=${abi}`);
}
// --fast (chỉ dev/e2e, cho `npm run qa`): chỉ build ABI của emulator, bỏ R8/PNG crunch/lint vital — bản phát hành vẫn build đủ.
if (has('--fast')) {
  if (flavor === 'release') { console.error('--fast không dùng cho release'); process.exit(2); }
  gradleArgs.push('-PreactNativeArchitectures=x86_64', '-Pandroid.enableMinifyInReleaseBuilds=false', '-Pandroid.enablePngCrunchInReleaseBuilds=false', '-x', 'lintVitalAnalyzeRelease', '-x', 'lintVitalReportRelease', '-x', 'lintVitalRelease');
}
const gradleCmd = `"${path.join(BB_ROOT, 'android', 'gradlew.bat')}"`;
const apkOut = path.join(buildDir, 'outputs', 'apk', variant, `app-${variant}.apk`);
const apkDst = path.join(BB_ROOT, 'apk', `app-${flavor}.apk`);

// Mỗi pha: {name, cmd, args, cwd} (lệnh con) hoặc {name, fn} (hàm tự chạy, tự giữ trần). Trần timeoutMin áp cho TỪNG pha.
const plan = [];
// Sinh src/core/content/generated/teacherCallAssets.generated.ts theo cờ (release: kiểm full trước, V-15).
if (flavor === 'release') plan.push({ name: 'validate', cmd: 'npx', args: ['tsx', 'tools/validate-content/index.ts'], cwd: REPO_ROOT });
if (!has('--no-content')) plan.push({ name: 'content', cmd: 'npx', args: ['tsx', 'tools/build-content/index.ts'], cwd: REPO_ROOT });
if (!has('--no-sync')) plan.push({ name: 'sync', cmd: 'powershell', args: ['-NoProfile', '-File', `"${path.join(REPO_ROOT, 'tools', 'qa', 'sync-bb.ps1')}"`], cwd: REPO_ROOT });
plan.push({ name: 'deps', dynamic: true }); // npm install trong C:\bb chỉ khi cần (xem lib/bb-deps.mjs)
plan.push({ name: 'prebuild', native: true }); // sinh lại icon/splash/manifest khi đầu vào native đổi (lib/native-project.mjs)
plan.push({ name: 'gradle', cmd: gradleCmd, args: gradleArgs, cwd: path.join(BB_ROOT, 'android') });
plan.push({ name: 'install', fn: true });

if (!has('--keep-cache')) for (const d of cacheDirs) console.log(`${dry ? '[dry-run] ' : ''}xoá ${d}`);
for (const p of plan) console.log(`${dry ? '[dry-run] ' : ''}[${p.name}] ${p.cmd ? `(${p.cwd}) ${p.cmd} ${p.args.join(' ')}` : p.native ? `(${BB_ROOT}) npx expo prebuild --platform android --no-install (chỉ khi icon/splash/app.config/plugins đổi)` : p.dynamic ? `(${BB_ROOT}) npm ${NPM_INSTALL_ARGS.join(' ')} (chỉ khi package*.json đổi/thiếu gói)` : `adb -s ${device ?? '<device>'} install -r ${apkDst} (timeout 120s x 3, heal adb)`}  env=${JSON.stringify(env)}`);
// Trần TỪNG pha: quá trần là bất thường, phải điều tra (xem --help).
const timeoutMin = resolveBuildTimeoutMin();
console.log(`${dry ? '[dry-run] ' : ''}TEACHER_CALL_ASSETS=${tcFlag.mode}`);
console.log(`${dry ? '[dry-run] ' : ''}trần build: ${timeoutMin} phút cho TỪNG pha (QA_BUILD_TIMEOUT_MIN, mặc định 7); quá trần -> kill cây tiến trình, chẩn đoán .qa-out/build-diagnosis-<ts>.txt, exit ${BUILD_TIMEOUT_EXIT}`);
if (dry) process.exit(0);

const out = path.join(REPO_ROOT, '.qa-out');
fs.mkdirSync(out, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const logPath = path.join(out, `build-${stamp}.log`);
const logFd = fs.openSync(logPath, 'a');
const tail = createTailBuffer(40);
const t0 = Date.now();
const phases = {}; // <tên>S (giây)
let stage = null;
const say = (m) => { const line = `${m}\n`; process.stdout.write(line); try { fs.writeSync(logFd, line); } catch { /* log đóng */ } tail.push(line); };

/** Chạy một lệnh bất đồng bộ với trần `timeoutMin` CỦA PHA NÀY; quá hạn -> kill cả cây. Đầu ra chuyển tiếp ra console + log file + bộ đệm 40 dòng. */
function runPhase(c, a, cwd, extraEnv = {}) {
  return new Promise((resolve) => {
    const child = spawn(c, a, { cwd, env: qaEnv({ ...env, ...extraEnv }), shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let timedOut = false;
    let settled = false;
    const finish = (code) => { if (settled) return; settled = true; clearTimeout(timer); resolve({ code, timedOut }); };
    const onData = (stream) => (chunk) => { stream.write(chunk); try { fs.writeSync(logFd, chunk); } catch { /* log đóng */ } tail.push(chunk); };
    child.stdout.on('data', onData(process.stdout));
    child.stderr.on('data', onData(process.stderr));
    const timer = setTimeout(() => {
      timedOut = true;
      console.error(`\nQUÁ TRẦN ${timeoutMin} phút của pha "${stage}": kill cây tiến trình (pid ${child.pid})`);
      killTree(child.pid);
      setTimeout(() => finish(-1), 5_000).unref?.(); // phòng sự kiện close không tới
    }, timeoutMin * 60_000);
    child.on('error', (e) => { console.error(String(e.message || e)); finish(-1); });
    child.on('close', (code) => finish(code ?? -1));
  });
}

/** Pha cài APK: tách khỏi expo (expo treo ở "Installing" dù Gradle xong). adb install -r có timeout riêng + retry + heal. */
function installPhase() {
  if (!device) { say('không có thiết bị: bỏ qua cài APK'); return { code: 0 }; }
  const r = installWithRetry({
    serial: device, apk: apkDst, runner: run, prepare: prepareDevice, heal: (s) => healAdbServer(s), log: say,
    attempts: 3, timeoutMs: Math.min(120_000, Math.floor((timeoutMin * 60_000 - 45_000) / 3)),
  });
  return { code: r.ok ? 0 : 1, timedOut: false };
}

let apk = null;
let bundleMd5 = null;
let code = 0;
let timedOut = false;
for (const p of plan) {
  stage = p.name;
  const tp = Date.now();
  let r;
  if (p.name === 'gradle' && !has('--keep-cache')) {
    // Xoá cache ngay trước expo (sau sync) để Gradle build lại bundle/asset.
    const tc = Date.now();
    for (const d of cacheDirs) fs.rmSync(d, { recursive: true, force: true });
    phases.cleanS = Math.round((Date.now() - tc) / 1000);
  }
  if (p.dynamic) {
    const need = planDepsInstall(BB_ROOT);
    say(`[deps] ${need.need ? `CẦN npm install: ${need.reason}` : `bỏ qua: ${need.reason}`}`);
    if (!need.need) { phases.depsS = 0; continue; }
    r = await runPhase('npm', NPM_INSTALL_ARGS, BB_ROOT);
    if (!r.timedOut && r.code === 0) { writeDepsStamp(BB_ROOT, need.fingerprint); say('[deps] npm install OK, đã ghi dấu'); }
  } else if (p.native) {
    const need = planPrebuild(REPO_ROOT, BB_ROOT);
    say(`[prebuild] ${need.need ? 'CẦN prebuild' : 'bỏ qua'}: ${need.reason}`);
    if (!need.need) { phases.prebuildS = 0; continue; }
    // APP_VARIANT=release: manifest gỡ INTERNET/overlay như dự án vẫn dùng; CI=1: không hỏi, sinh lại thư mục android.
    r = await runPhase('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install'], BB_ROOT, { APP_VARIANT: 'release', CI: '1' });
    if (!r.timedOut && r.code === 0) {
      try {
        applyNativeTweaks(BB_ROOT);
        writeNativeStamp(BB_ROOT, need.hash);
        say('[prebuild] OK, đã áp lại tinh chỉnh native');
      } catch (e) { say(`[prebuild] ${e.message}`); r = { code: 1 }; }
    }
  } else if (p.fn) {
    r = installPhase();
  } else {
    r = await runPhase(p.cmd, p.args, p.cwd);
  }
  phases[`${p.name}S`] = Math.round((Date.now() - tp) / 1000);
  if (r.timedOut) { timedOut = true; code = BUILD_TIMEOUT_EXIT; break; }
  if (r.code !== 0) { code = r.code; say(`pha "${p.name}" LỖI (exit ${r.code})`); break; }
  if (p.name === 'gradle') {
    // Chép APK ra apk/app-<flavor>.apk NGAY sau gradle (trước khi cài) để cài từ bản sao ổn định.
    try {
      fs.mkdirSync(path.dirname(apkDst), { recursive: true });
      fs.copyFileSync(apkOut, apkDst);
      apk = apkDst;
      say(`APK: ${apkDst} ${fs.statSync(apkDst).size} B`);
    } catch (e) { console.error(`không chép được APK từ ${apkOut}: ${e.message}`); code = 1; break; }
  }
}
const sec = Math.round((Date.now() - t0) / 1000);
if (timedOut) {
  const adb = run('adb', ['devices'], { timeout: 10_000, throwOnTimeout: false });
  const info = {
    flavor, timeoutMin, elapsedS: sec, phases, stage, logTail: tail.lines(),
    procs: listBuildProcesses(), diskFreeGb: diskFreeGbOf(BB_ROOT), adbRaw: adb.timedOut ? '(adb devices quá 10s)' : adb.stdout, adbDevices: adb.timedOut ? [] : parseAdbDevices(adb.stdout),
    longestPath: longestPathUnder(path.join(BB_ROOT, 'android')),
  };
  const text = formatDiagnosis(info);
  const diagPath = path.join(out, `build-diagnosis-${stamp}.txt`);
  fs.writeFileSync(diagPath, text + '\n');
  console.error(`\n${text}\n\nChẩn đoán đã ghi: ${diagPath}\nLog build đầy đủ: ${logPath}`);
}
code = buildExitCode({ timedOut, code });
try { fs.closeSync(logFd); } catch { /* đã đóng */ }
if (code === 0) {
  try {
    const ad = path.join(buildDir, 'intermediates', 'assets', variant);
    const hit = fs.readdirSync(ad).map((d) => path.join(ad, d, 'index.android.bundle')).find((f) => fs.existsSync(f));
    if (hit) { bundleMd5 = crypto.createHash('md5').update(fs.readFileSync(hit)).digest('hex'); console.log(`bundle md5: ${bundleMd5} (${hit})`); }
  } catch (e) { console.error(`không tính được md5 bundle: ${e.message}`); }
}
console.log(`build ${flavor} ${code === 0 ? 'OK' : timedOut ? `QUÁ TRẦN ${timeoutMin} phút ở pha ${stage} (exit ${BUILD_TIMEOUT_EXIT})` : `LỖI ở pha ${stage}`} trong ${sec}s (${Object.entries(phases).map(([k, v]) => `${k.replace(/S$/, '')} ${v}s`).join(', ')})`);
fs.appendFileSync(path.join(out, 'build-log.jsonl'), JSON.stringify({ at: new Date().toISOString(), flavor, variant, seconds: sec, code, timedOut, timeoutMin, phases, stage, apk, bundleMd5 }) + '\n');
process.exit(code);
