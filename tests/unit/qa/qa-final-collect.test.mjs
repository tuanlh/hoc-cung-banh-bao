// Test tools/qa/final-collect.mjs (T156 gom báo cáo QA-FINAL): gộp đa wave, provenance bản app, PASS bản cũ không hợp lệ -> cảnh báo,
// video ledger + gfx, nén contact sheet theo ngân sách, idempotent, không xoá file ngoài sheets của --out.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { collect, parseVideoLog, classify, normalizeConfig, resolveBuild, buildSheets, loadBuilds, currentBuild, readTextAuto } from '../../../tools/qa/final-collect.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const CUR = 'aaaaaaaa11112222333344445555666';
const T_OLD_BUILD = '2026-11-18T06:48:00.000Z';
const T_CUR_BUILD = '2026-11-19T07:10:20.790Z';

const tmp = (p) => fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), p));
const wj = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof o === 'string' ? o : JSON.stringify(o)); };
async function png(f, w = 320, h = 200, noise = false) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const create = { width: w, height: h, channels: 3, background: '#4a90d9' };
  if (noise) create.noise = { type: 'gaussian', mean: 128, sigma: 70 };
  await sharp({ create }).png().toFile(f);
  return f;
}
const res = (id, status, startedAt, extra = {}) => ({ id, status, flowOk: status === 'pass', checks: [], snapshots: [], shots: [], timing: { startedAt, totalMs: 1000, steps: {} }, ...extra });

/** Dựng .qa-out giả: build cũ + build hiện tại, 2 wave (+ wave video). Trả {qaOut}. */
async function fixture() {
  const qaOut = tmp('qa-final-');
  wj(path.join(qaOut, 'build-log.jsonl'), [
    { at: T_OLD_BUILD, flavor: 'e2e', variant: 'release', seconds: 60, code: 0 },
    { at: '2026-11-19T02:26:02.817Z', flavor: 'e2e', variant: 'release', seconds: 2, code: 1 },
    { at: T_CUR_BUILD, flavor: 'e2e', variant: 'release', seconds: 146, code: 0, timedOut: false, bundleMd5: CUR },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n');
  const shot = async (wave, id) => [await png(path.join(qaOut, wave, 'imgs', `${id}__mid-ready.png`)), await png(path.join(qaOut, wave, 'imgs', `${id}__final.png`))];
  // waveA: cũ + 1 kết quả mới hơn waveB
  const A = path.join(qaOut, 'waveA');
  wj(path.join(A, 'results', 'old-valid.json'), res('old-valid', 'pass', '2026-11-18T10:00:00.000Z', { shots: await shot('waveA', 'old-valid') }));
  wj(path.join(A, 'results', 'old-rerun.json'), res('old-rerun', 'pass', '2026-11-18T10:01:00.000Z', { shots: await shot('waveA', 'old-rerun') }));
  wj(path.join(A, 'results', 'dup.json'), res('dup', 'pass', '2026-11-18T10:02:00.000Z', { shots: await shot('waveA', 'dup') }));
  wj(path.join(A, 'results', 'keepnew.json'), res('keepnew', 'pass', '2026-11-19T09:00:00.000Z', { runFingerprint: 'fp1', shots: await shot('waveA', 'keepnew') }));
  wj(path.join(A, 'results', 'infra-case.json'), res('infra-case', 'pass', '2026-11-18T10:03:00.000Z', { shots: await shot('waveA', 'infra-case') }));
  wj(path.join(A, 'results', 'ghost.json'), res('ghost', 'pass', '2026-11-18T10:04:00.000Z'));
  wj(path.join(A, 'results', 'bad.json'), res('bad', 'fail', '2026-11-18T10:05:00.000Z', { checks: [{ id: 'R1', pass: false, violations: [1] }], shots: await shot('waveA', 'bad') }));
  wj(path.join(A, 'runs.json'), { runs: [{ n: 1, endedAt: '2026-11-19T09:10:00.000Z', fingerprint: { id: 'fp1', bundleMd5: CUR, builtAt: T_CUR_BUILD } }], video: {} });
  // waveB: dup mới hơn (bản hiện tại), keepnew cũ hơn, infra đè lên pass cũ, video ledger
  const B = path.join(qaOut, 'waveB');
  wj(path.join(B, 'results', 'dup.json'), res('dup', 'pass', '2026-11-19T08:00:00.000Z', { runFingerprint: 'fp1', shots: await shot('waveB', 'dup') }));
  wj(path.join(B, 'results', 'keepnew.json'), res('keepnew', 'pass', '2026-11-18T09:00:00.000Z'));
  wj(path.join(B, 'results', 'infra-case.json'), res('infra-case', 'infra-error', '2026-11-19T08:30:00.000Z'));
  wj(path.join(B, 'runs.json'), {
    runs: [{ n: 1, endedAt: '2026-11-19T08:05:00.000Z', fingerprint: { id: 'fp1', bundleMd5: CUR, builtAt: T_CUR_BUILD } }],
    video: { 'vid-video': { status: 'pass', runIndex: 1, runFingerprint: 'fp1' } },
  });
  // video: gfxinfo + sheets + log
  const vd = path.join(qaOut, 'waveB-video', 'videos', 'vid-video');
  wj(path.join(vd, 'gfxinfo.json'), { id: 'R13', pass: true, warn: [{ reason: 'x' }], info: { total: 300, janky: 150, jankyPct: 50, p90: 60, p95: 70, p99: 90, status: 'warn' } });
  for (let i = 1; i <= 3; i++) await png(path.join(vd, `sheet-01-0${i}.png`), 960, 540);
  fs.writeFileSync(path.join(vd, 'rec-01.mp4'), 'x');
  wj(path.join(qaOut, 'waveB-video.log'), `noise\n{\n  "flowExit": 0,\n  "videos": [\n    "C:\\\\x\\\\.qa-out\\\\waveB-video\\\\videos\\\\vid-video\\\\rec-01.mp4"\n  ],\n  "timing": {\n    "startedAt": "2026-11-19T08:46:54.786Z",\n    "steps": { "recordMs": 79172 }\n  }\n}\n`);
  return qaOut;
}

const CATALOG = ['old-valid', 'old-rerun', 'dup', 'keepnew', 'infra-case', 'bad', 'missing-one'].map((id) => ({ id, type: 'snap' })).concat([{ id: 'vid-video', type: 'video' }]);
const CONFIG = { validOld: [{ name: 'nhóm', reason: 'không đụng game này', ids: ['old-valid', 'infra-case', 'khong-co-trong-catalog'] }], priorityWaves: [], excludeWaves: [] };
const base = (qaOut, outDir, extra = {}) => ({ qaOut, outDir, catalog: CATALOG, config: CONFIG, waves: ['waveA', 'waveB'], baselineGfx: { default: { jankyPct: 10, p90: 30, total: 400 } }, catalogChecks: false, catalogHash: 'h1', toolsHash: 't1', head: 'abc', ...extra });

test('gộp 2 wave: lượt mới hơn thắng, infra không đè PASS, id ngoài catalog bị bỏ qua + cảnh báo', async () => {
  const qaOut = await fixture();
  const out = tmp('qa-final-out-');
  const sm = await collect(base(qaOut, out));
  const st = Object.fromEntries(sm.scenarios.map((s) => [s.id, s]));
  assert.equal(st.dup.wave, 'waveB');
  assert.equal(st.dup.state, 'pass-current');
  assert.equal(st.keepnew.wave, 'waveA', 'waveA có startedAt mới hơn dù waveB đứng sau');
  assert.equal(st['infra-case'].wave, 'waveA', 'infra-error không đè PASS thật');
  assert.equal(st['infra-case'].state, 'pass-old-valid');
  assert.equal(st.bad.state, 'fail');
  assert.match(st.bad.note, /R1/);
  assert.equal(st['missing-one'].state, 'missing');
  assert.equal(sm.counts.total, 8);
  assert.ok(sm.unknownIds.includes('ghost'));
  assert.ok(sm.warnings.some((w) => /ghost/.test(w) && /catalog/.test(w)));
  assert.ok(sm.warnings.some((w) => /khong-co-trong-catalog/.test(w)), 'id trong final-provenance không có trong catalog phải cảnh báo');
});

test('provenance: bản hiện tại vs bản cũ (build gần nhất trước lúc chạy); PASS cũ ngoài danh sách hợp lệ -> cảnh báo + CẦN CHẠY LẠI', async () => {
  const qaOut = await fixture();
  const out = tmp('qa-final-out-');
  const sm = await collect(base(qaOut, out));
  const st = Object.fromEntries(sm.scenarios.map((s) => [s.id, s]));
  assert.equal(st['old-valid'].state, 'pass-old-valid');
  assert.equal(st['old-valid'].build.current, false);
  assert.match(st['old-valid'].build.label, /bản cũ \(build 2026-11-18T06:48Z\)/);
  assert.equal(st['old-rerun'].state, 'pass-old-rerun');
  assert.deepEqual(sm.needRerun, ['old-rerun']);
  assert.ok(sm.warnings.some((w) => /CẦN CHẠY LẠI/.test(w) && /old-rerun/.test(w)));
  assert.match(st.dup.build.label, /bản hiện tại \(aaaaaaaa\)/);
  assert.equal(sm.counts.passCurrent, 3); // dup, keepnew, vid-video
  assert.equal(sm.counts.passOldValid, 2);
  assert.equal(sm.counts.passOldRerun, 1);
  const md = fs.readFileSync(path.join(out, 'report.md'), 'utf8');
  assert.match(md, /PASS bản cũ - CẦN CHẠY LẠI/);
  assert.match(md, /## PASS ở bản cũ/);
  assert.match(md, /Căn cứ: không đụng game này/);
});

test('video: đọc sổ runs.json + gfxinfo + recordMs từ log, so baseline; sheet video-mid vào báo cáo', async () => {
  const qaOut = await fixture();
  const out = tmp('qa-final-out-');
  const sm = await collect(base(qaOut, out));
  const v = sm.videos[0];
  assert.equal(v.id, 'vid-video');
  assert.equal(v.status, 'pass');
  assert.equal(v.recordMs, 79172);
  assert.equal(v.gfx.jankyPct, 50);
  assert.equal(v.baselineKey, 'default');
  const row = sm.scenarios.find((s) => s.id === 'vid-video');
  assert.equal(row.state, 'pass-current');
  assert.ok(fs.existsSync(path.join(out, 'sheets', 'video-vid-video.jpg')));
  const md = fs.readFileSync(path.join(out, 'report.md'), 'utf8');
  assert.match(md, /vid-video \| pass \| 79172 \| WARN \| 50 \| 60/);
  assert.match(md, /Baseline độ mượt cho màn video/);
});

test('idempotent: chạy lại cho report.md y hệt; xoá sheet cũ của chính nó nhưng KHÔNG xoá file khác trong --out; không ghi ngoài --out', async () => {
  const qaOut = await fixture();
  const out = tmp('qa-final-out-');
  fs.writeFileSync(path.join(out, 'checklist-hau-kiem.md'), 'giữ');
  fs.mkdirSync(path.join(out, 'sheets'), { recursive: true });
  fs.writeFileSync(path.join(out, 'sheets', 'sheet-99.jpg'), 'cũ');
  fs.writeFileSync(path.join(out, 'sheets', 'ghi-chu.txt'), 'giữ');
  await collect(base(qaOut, out));
  const r1 = fs.readFileSync(path.join(out, 'report.md'), 'utf8');
  const before = fs.readdirSync(qaOut).sort().join(',');
  await collect(base(qaOut, out));
  assert.equal(fs.readFileSync(path.join(out, 'report.md'), 'utf8'), r1);
  assert.equal(fs.readdirSync(qaOut).sort().join(','), before, 'không tạo/xoá gì trong .qa-out');
  assert.equal(fs.readFileSync(path.join(out, 'checklist-hau-kiem.md'), 'utf8'), 'giữ');
  assert.ok(fs.existsSync(path.join(out, 'sheets', 'ghi-chu.txt')));
  assert.ok(!fs.existsSync(path.join(out, 'sheets', 'sheet-99.jpg')));
});

test('nén sheet: ảnh nhiễu lớn vẫn <= ngân sách (hạ chất lượng/độ phân giải dần), tên ổn định', async () => {
  const d = tmp('qa-final-sheet-');
  const images = [];
  for (let i = 0; i < 26; i++) images.push({ id: `s${String(i).padStart(2, '0')}`, file: await png(path.join(d, 'in', `s${i}.png`), 1000, 700, true) });
  const videoSheets = [{ id: 'v-video', file: await png(path.join(d, 'in', 'v.png'), 1920, 1080, true) }];
  const budgetBytes = 600 * 1024;
  const out = path.join(d, 'sheets');
  const r = await buildSheets({ images, videoSheets, dir: out, budgetBytes });
  assert.ok(r.attempt > 1, 'lần đầu phải vượt ngân sách với ảnh nhiễu');
  assert.equal(r.overBudget, false);
  assert.ok(r.bytes <= budgetBytes, `${r.bytes} > ${budgetBytes}`);
  assert.deepEqual(r.sheets.map((s) => s.file), ['sheet-01.jpg', 'sheet-02.jpg', 'sheet-03.jpg']);
  assert.equal(r.sheets[0].ids.length, 12);
  assert.ok(fs.existsSync(path.join(out, 'video-v-video.jpg')));
  const total = fs.readdirSync(out).reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0);
  assert.equal(total, r.bytes);
});

test('hàm thuần: parseVideoLog, classify, resolveBuild, readTextAuto (UTF-16), loadBuilds/currentBuild', () => {
  const log = '{\n "flowExit": 0,\n "videos": ["C:\\\\a\\\\videos\\\\jigsaw-video\\\\rec-01.mp4"],\n "timing": { "startedAt": "2026-11-19T08:00:00.000Z", "steps": { "recordMs": 1234 } }\n}\n{\n "flowExit": 0,\n "videos": ["C:\\\\a\\\\videos\\\\memory-match-video\\\\rec-01.mp4"],\n "timing": { "steps": { "recordMs": 99 } }\n}';
  const m = parseVideoLog(log);
  assert.equal(m.get('jigsaw-video').recordMs, 1234);
  assert.equal(m.get('jigsaw-video').startedAt, '2026-11-19T08:00:00.000Z');
  assert.equal(m.get('memory-match-video').recordMs, 99);
  const cfg = normalizeConfig(CONFIG);
  assert.equal(classify('pass', { current: true }, 'x', cfg).state, 'pass-current');
  assert.equal(classify('pass', { current: false }, 'old-valid', cfg).state, 'pass-old-valid');
  assert.equal(classify('pass', { current: false }, 'zzz', cfg).state, 'pass-old-rerun');
  assert.equal(classify('infra-error', { current: false }, 'x', cfg).state, 'infra');
  assert.equal(classify('review', { current: true }, 'x', cfg).state, 'review');
  const d = tmp('qa-final-u-');
  fs.writeFileSync(path.join(d, 'u16.txt'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('LEAK-CHECK OK', 'utf16le')]));
  assert.equal(readTextAuto(path.join(d, 'u16.txt')), 'LEAK-CHECK OK');
  wj(path.join(d, 'build-log.jsonl'), [{ at: T_OLD_BUILD, flavor: 'e2e', code: 0 }, { at: '2026-11-19T01:00:00Z', flavor: 'release', code: 0, bundleMd5: 'ff' }, { at: T_CUR_BUILD, flavor: 'e2e', code: 0, bundleMd5: CUR }, { at: '2026-11-19T09:00:00Z', flavor: 'e2e', code: 1 }].map((x) => JSON.stringify(x)).join('\n'));
  const builds = loadBuilds(d);
  assert.equal(builds.length, 2, 'chỉ e2e code 0');
  const cur = currentBuild(builds, cfg);
  assert.equal(cur.md5, CUR);
  const ctx = { builds, ledgers: new Map(), current: cur };
  assert.equal(resolveBuild({ startedAt: '2026-11-18T12:00:00Z' }, ctx).current, false);
  assert.equal(resolveBuild({ startedAt: '2026-11-19T08:00:00Z' }, ctx).current, true);
  assert.equal(resolveBuild({ startedAt: '2026-11-17T00:00:00Z' }, ctx).label, 'bản không xác định');
});

test('CLI: --help exit 0; cờ lạ exit 2', () => {
  const run = (a) => spawnSync(process.execPath, [path.join(ROOT, 'tools', 'qa', 'final-collect.mjs'), ...a], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
  const h = run(['--help']);
  assert.equal(h.status, 0, h.stderr);
  assert.match(h.stdout, /--waves/);
  assert.equal(run(['--khong-co']).status, 2);
});
