// T148: quay video + gfxinfo (R13) khi chạy một kịch bản. Dùng (qa:video):
//   node tools/qa/video.mjs --by-id <scenarioId> [--wave W] [--device serial] [--no-flow --seconds N] [--save-baseline]
// - Quay bằng `adb shell screenrecord` tự cắt đoạn 170s (giới hạn 180s của screenrecord), chạy song song flow Maestro của kịch bản
//   (flow cũng có thể tự dùng startRecording/stopRecording cho clip ngắn). --no-flow: chỉ quay N giây (mặc định 20).
// - ffmpeg: fps=4, scale 320 rộng, tile 6x6 -> contact sheet PNG (.qa-out/<wave>/videos/<id>/sheet-NN.png) cho agent chấm R16.
// - gfxinfo: `dumpsys gfxinfo` reset trước / đọc sau -> gfxinfo.json. R13 trên emulator = so TƯƠNG ĐỐI với tools/qa/baseline-gfx.json
//   (WARN khi xấu đi > 25%, không chặn; --save-baseline ghi số đo hiện tại làm baseline cho kịch bản). Ngưỡng tuyệt đối
//   (janky < 5%, p90 < 20ms) chỉ kiểm trên Galaxy A22 thật (hậu kiểm H6).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pickDevice, adb, run, qaEnv, pmClear, clearLogcat, withDisplayProfile, ensureDevice, killTree, QaTimeoutError, FFMPEG_TIMEOUT_MS, MAESTRO_TEST_TIMEOUT_MS, STOP_RECORD_TIMEOUT_MS, APP_ID, REPO_ROOT } from './env.mjs';
import timingLib from './lib/timing.cjs';

const { createTiming } = timingLib;
import { loadCatalog, QA_DIR } from './lib/catalog.mjs';
import { sleep } from './lib/device.mjs';
import perf from './lib/perf.cjs';

const SEG = 170;
const BASELINE_FILE = path.join(REPO_ROOT, 'tools', 'qa', 'baseline-gfx.json');
/** Baseline gfxinfo của emulator: { "default": {jankyPct,p90}, "<scenarioId>": {...} }. */
function loadGfxBaseline(id) {
  try {
    const b = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'));
    return b[id] ?? b.default ?? null;
  } catch {
    return null;
  }
}
const shq = (s) => `"${String(s).replace(/"/g, '\\"')}"`;

/** Chạy bất đồng bộ, gom output. opts.timeoutMs (mặc định 15 phút): hết giờ -> giết cây tiến trình, trả {code:-1, timedOut:true}. */
function runAsync(cmd, args, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? MAESTRO_TEST_TIMEOUT_MS;
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { env: qaEnv(), shell: true, cwd: opts.cwd, windowsHide: true });
    opts.onSpawn?.(p.pid);
    let out = '';
    let done = false;
    const end = (r) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(r);
    };
    const timer = timeoutMs > 0 ? setTimeout(() => {
      killTree(p.pid);
      end({ code: -1, timedOut: true, out: `${out}\n${new QaTimeoutError(cmd, args, timeoutMs).message}` });
    }, timeoutMs) : undefined;
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => end({ code, out }));
  });
}

/** Quay liên tục theo đoạn 170s tới khi stop(); trả danh sách file trên thiết bị. */
export function startRecorder(serial) {
  let stopped = false;
  let curPid = 0;
  const remote = [];
  const loop = (async () => {
    for (let n = 0; !stopped; n++) {
      const f = `/sdcard/qa_rec_${Date.now()}_${n}.mp4`;
      remote.push(f);
      await runAsync('adb', ['-s', serial, 'shell', 'screenrecord', '--time-limit', String(SEG), f], { timeoutMs: (SEG + 30) * 1000, onSpawn: (pid) => (curPid = pid) });
    }
  })();
  const finishedWithin = (ms) => Promise.race([loop.then(() => true), sleep(ms).then(() => false)]);
  return {
    remote,
    async stop() {
      stopped = true;
      adb(serial, ['shell', 'pkill', '-INT', 'screenrecord'], { throwOnTimeout: false }); // để mp4 được đóng đúng
      if (!(await finishedWithin(STOP_RECORD_TIMEOUT_MS))) {
        console.error(`CẢNH BÁO: screenrecord không dừng sau ${STOP_RECORD_TIMEOUT_MS}ms -> kill (mp4 cuối có thể hỏng).`);
        adb(serial, ['shell', 'pkill', '-9', 'screenrecord'], { throwOnTimeout: false });
        killTree(curPid);
        if (!(await finishedWithin(5000))) throw new Error('Không dừng được screenrecord (đã kill, vẫn treo): kiểm tra thiết bị.');
      }
      await sleep(500);
    },
  };
}

export function contactSheets(mp4, outDir, prefix) {
  const r = run('ffmpeg', ['-y', '-i', shq(mp4), '-vf', shq('fps=4,scale=320:-1,tile=6x6'), shq(path.join(outDir, `${prefix}-%02d.png`))], { timeout: FFMPEG_TIMEOUT_MS, throwOnTimeout: false });
  if (r.timedOut) console.error(`LỖI: ffmpeg hết thời gian ${FFMPEG_TIMEOUT_MS}ms với ${mp4} (không tạo contact sheet).`);
  return r.code === 0;
}

export async function recordWhile(serial, outDir, fn, { baseline = null, saveBaselineId = null } = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const T = createTiming((m) => console.log(m));
  adb(serial, ['shell', 'dumpsys', 'gfxinfo', APP_ID, 'reset']);
  const rec = startRecorder(serial);
  let result;
  T.log('bắt đầu quay + chạy flow');
  try {
    result = await T.time('recordMs', fn);
  } finally {
    await T.time('stopRecordMs', () => rec.stop());
  }
  T.log('đọc gfxinfo');
  const gfxRaw = adb(serial, ['shell', 'dumpsys', 'gfxinfo', APP_ID, 'framestats']).stdout;
  fs.writeFileSync(path.join(outDir, 'gfxinfo.txt'), gfxRaw);
  const parsed = perf.parseGfxinfo(gfxRaw);
  if (saveBaselineId) {
    let all = {};
    try { all = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')); } catch { /* chưa có */ }
    all[saveBaselineId] = { jankyPct: parsed.jankyPct, p90: parsed.p90, total: parsed.total };
    if (!all.default) all.default = all[saveBaselineId];
    fs.writeFileSync(BASELINE_FILE, JSON.stringify(all, null, 2) + '\n');
  }
  const gfx = perf.checkR13(parsed, baseline);
  fs.writeFileSync(path.join(outDir, 'gfxinfo.json'), JSON.stringify(gfx, null, 2));
  const files = [];
  rec.remote.forEach((rf, i) => {
    const local = path.join(outDir, `rec-${String(i + 1).padStart(2, '0')}.mp4`);
    const pulled = adb(serial, ['pull', rf, shq(local)], { timeout: 120_000, throwOnTimeout: false });
    if (pulled.code !== 0) console.error(`CẢNH BÁO: adb pull ${rf} lỗi${pulled.timedOut ? ' (hết thời gian)' : ''}: ${pulled.stderr.trim().slice(0, 200)}`);
    adb(serial, ['shell', 'rm', rf]);
    if (pulled.code === 0 && fs.existsSync(local) && fs.statSync(local).size > 0) {
      files.push(local);
      T.timeSync('ffmpegMs', () => contactSheets(local, outDir, `sheet-${String(i + 1).padStart(2, '0')}`));
    }
  });
  T.log('xong');
  return { result, files, gfx, timing: T.finish() };
}

if (process.argv[1] && process.argv[1].endsWith('video.mjs')) {
  const a = process.argv.slice(2);
  const arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const id = arg('--by-id');
  const wave = arg('--wave', 'video');
  const serial = pickDevice(arg('--device'));
  const noFlow = a.includes('--no-flow');
  const s = id ? loadCatalog().find((x) => x.id === id) : null;
  if (!noFlow && !s) {
    console.error('Cần --by-id <scenarioId> hợp lệ (hoặc --no-flow --seconds N).');
    process.exit(2);
  }
  const outDir = path.join(REPO_ROOT, '.qa-out', wave, 'videos', id || 'manual');
  if (!ensureDevice(serial)) {
    console.error(`Thiết bị ${serial} không sẵn sàng (adb get-state != device) sau 60s: dừng, không quay.`);
    process.exit(3);
  }
  const tSetup = Date.now();
  if (s) {
    withDisplayProfile(serial, s.profile);
    pmClear(serial);
    clearLogcat(serial);
  }
  const setupMs = Date.now() - tSetup;
  const { result, files, gfx, timing } = await recordWhile(serial, outDir, async () => {
    if (noFlow) return sleep(Number(arg('--seconds', 20)) * 1000).then(() => ({ code: 0 }));
    const env = Object.entries({ scenarioId: s.id, ...(s.params ?? {}) }).flatMap(([k, v]) => ['-e', shq(`${k}=${v}`)]);
    return runAsync('maestro', ['--device', serial, 'test', `--test-output-dir=${shq(outDir)}`, ...env, shq(path.join(QA_DIR, s.flow))], { cwd: outDir, timeoutMs: (Number(process.env.QA_SCENARIO_TIMEOUT_MIN) || MAESTRO_TEST_TIMEOUT_MS / 60_000) * 60_000 });
  }, { baseline: loadGfxBaseline(id), saveBaselineId: a.includes('--save-baseline') ? id || 'default' : null });
  console.log(JSON.stringify({ flowExit: result?.code, videos: files, gfxStatus: gfx.info.status, gfxWarn: gfx.warn ?? [], gfx: gfx.info, timing: { ...timing, steps: { setupMs, ...timing.steps } } }, null, 2));
  if (result?.timedOut) console.error('Flow bị timeout (đã giết maestro).');
  process.exit(result?.code ? 1 : 0);
}
