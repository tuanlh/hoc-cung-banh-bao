// T156 QA-FINAL: GOM báo cáo từ nhiều wave (không chạy lại cả catalog). Dùng (qa:collect):
//   node tools/qa/final-collect.mjs [--waves a,b,c] [--out <dir>] [--qa-out <dir>] [--budget-mb 4.5]
//        [--monkey f.json] [--stress f.json] [--leak f.log] [--no-sheets] [--no-catalog-check] [--strict]
// - Mặc định tự quét .qa-out/*/results (trừ thư mục loại ở tests/qa/final-provenance.yaml), mỗi id lấy lượt MỚI NHẤT
//   (timing.startedAt; infra-error không đè kết quả thật) bằng mergeWaveDirs của report.mjs.
// - Mỗi kịch bản ghi PROVENANCE (wave, thời điểm, bản app = bundleMd5 từ runs.json/build-log, "bản hiện tại" hay "bản cũ").
//   PASS ở bản cũ chỉ được coi là hợp lệ nếu id nằm trong validOld của tests/qa/final-provenance.yaml; ngược lại: cảnh báo + "CẦN CHẠY LẠI".
// - 5 kịch bản type=video không có results/: đọc sổ runs.json[...].video + .qa-out/<wave>-video/videos/<id>/gfxinfo.json (+ log recordMs).
// - Contact sheet JPEG nén (tổng <= ngân sách), 1-2 ảnh/kịch bản + 1 sheet video-mid/clip.
// - Đầu ra (mặc định specs/001-learning-games-mvp/qa/final/): report.md, summary.json, sheets/*.jpg. Chạy lại nhiều lần được; chỉ động tới thư mục --out.
// Thoát 0 (kể cả có cảnh báo); --strict: thoát 3 nếu còn FAIL/REVIEW/infra/chưa có/PASS cũ cần chạy lại.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { REPO, loadCatalog, loadYaml, catalogHash, registeredGameTypes } from './lib/catalog.mjs';
import { loadResults, mergeWaveDirs } from './report.mjs';
import { makeSheets, MAX_PER_SHEET } from './sheet.mjs';

export const DEFAULT_OUT = path.join(REPO, 'specs', '001-learning-games-mvp', 'qa', 'final');
export const CONFIG_FILE = path.join(REPO, 'tests', 'qa', 'final-provenance.yaml');
const BASELINE_GFX = path.join(REPO, 'tools', 'qa', 'baseline-gfx.json');

/** Đọc text UTF-8 hoặc UTF-16LE (log PowerShell/Tee-Object). */
export function readTextAuto(file) {
  const b = fs.readFileSync(file);
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) return b.subarray(2).toString('utf16le');
  return b.toString('utf8').replace(/^﻿/, '');
}
const readJson = (f) => JSON.parse(readTextAuto(f));
const tryJson = (f) => { try { return readJson(f); } catch { return null; } };
const isoMin = (t) => { const d = new Date(t); return Number.isFinite(d.getTime()) ? `${d.toISOString().slice(0, 16)}Z` : '?'; };
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(0)}%` : '-');

// ---------------------------------------------------------------- cấu hình
export function loadConfig(file = CONFIG_FILE) {
  const raw = fs.existsSync(file) ? loadYaml(file) ?? {} : {};
  return normalizeConfig(raw);
}

export function normalizeConfig(raw = {}) {
  const groups = (raw.validOld ?? []).map((g) => ({ name: g.name ?? '(không tên)', reason: g.reason ?? '', ids: g.ids ?? [] }));
  const validOld = new Map();
  for (const g of groups) for (const id of g.ids) if (!validOld.has(id)) validOld.set(id, { group: g.name, reason: g.reason });
  return {
    currentBundleMd5: raw.currentBundleMd5 ?? null,
    priorityWaves: raw.priorityWaves ?? [],
    excludeWaves: (raw.excludeWaves ?? []).map((r) => new RegExp(r)),
    groups,
    validOld,
  };
}

// ---------------------------------------------------------------- build
/** Các build e2e thành công (code 0) trong build-log.jsonl, sắp theo thời điểm tăng dần. */
export function loadBuilds(qaOut) {
  const f = path.join(qaOut, 'build-log.jsonl');
  if (!fs.existsSync(f)) return [];
  return readTextAuto(f).split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((b) => b && b.flavor === 'e2e' && b.code === 0 && b.at && !b.timedOut)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** Bản hiện tại: cấu hình currentBundleMd5, hoặc build e2e CUỐI có bundleMd5. */
export function currentBuild(builds, cfg) {
  if (cfg.currentBundleMd5) {
    const b = builds.find((x) => x.bundleMd5 === cfg.currentBundleMd5);
    return { md5: cfg.currentBundleMd5, at: b?.at ?? null };
  }
  const withMd5 = builds.filter((b) => b.bundleMd5);
  const last = withMd5[withMd5.length - 1];
  return last ? { md5: last.bundleMd5, at: last.at } : { md5: null, at: builds.length ? builds[builds.length - 1].at : null };
}

/** Sổ runs.json của mọi wave: Map<tênWave, json>. */
export function loadLedgers(qaOut) {
  const m = new Map();
  if (!fs.existsSync(qaOut)) return m;
  for (const e of fs.readdirSync(qaOut, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const j = tryJson(path.join(qaOut, e.name, 'runs.json'));
    if (j) m.set(e.name, j);
  }
  return m;
}

/**
 * Bản app của một lượt: ưu tiên fingerprint (runFingerprint -> runs.json của wave rồi của mọi wave), sau đó build e2e gần nhất TRƯỚC thời điểm chạy.
 * Trả {md5, builtAt, source, current:boolean|null, label}.
 */
export function resolveBuild({ fingerprintId, startedAt, wave }, ctx) {
  let b = null;
  if (fingerprintId) {
    const search = [ctx.ledgers.get(wave), ...ctx.ledgers.values()];
    for (const led of search) {
      const fp = led?.runs?.map((r) => r.fingerprint).find((f) => f?.id === fingerprintId);
      if (fp) { b = { md5: fp.bundleMd5 ?? null, builtAt: fp.builtAt ?? null, source: `runs.json (${fp.id})` }; break; }
    }
  }
  if (!b) {
    const t = Date.parse(startedAt);
    let near = null;
    if (Number.isFinite(t)) for (const x of ctx.builds) if (Date.parse(x.at) <= t) near = x;
    b = near ? { md5: near.bundleMd5 ?? null, builtAt: near.at, source: 'build-log (gần nhất trước lúc chạy)' } : { md5: null, builtAt: null, source: 'không xác định' };
  }
  const cur = ctx.current;
  if (b.md5 && cur.md5) b.current = b.md5 === cur.md5;
  else if (b.builtAt && cur.at) b.current = Date.parse(b.builtAt) >= Date.parse(cur.at);
  else b.current = null;
  b.label = b.current ? `bản hiện tại (${(b.md5 ?? '').slice(0, 8) || isoMin(b.builtAt)})` : b.builtAt ? `bản cũ (build ${isoMin(b.builtAt)}${b.md5 ? `, ${b.md5.slice(0, 8)}` : ''})` : 'bản không xác định';
  return b;
}

// ---------------------------------------------------------------- quét wave
export function listWaveDirs(qaOut, cfg, explicit = null) {
  if (explicit?.length) return explicit.map((w) => (path.isAbsolute(w) ? w : path.join(qaOut, w))).filter((d) => fs.existsSync(path.join(d, 'results')));
  if (!fs.existsSync(qaOut)) return [];
  const names = fs.readdirSync(qaOut, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(qaOut, e.name, 'results')) && !cfg.excludeWaves.some((re) => re.test(e.name)))
    .map((e) => e.name);
  const pri = cfg.priorityWaves.filter((n) => names.includes(n));
  const rest = names.filter((n) => !pri.includes(n)).sort((a, b) => fs.statSync(path.join(qaOut, a)).mtimeMs - fs.statSync(path.join(qaOut, b)).mtimeMs);
  // Đứng SAU = ưu tiên cao hơn khi không so được thời điểm: ưu tiên thấp nhất của priorityWaves đứng trước.
  return [...rest, ...[...pri].reverse()].map((n) => path.join(qaOut, n));
}

/** id|startedAt -> các thư mục wave có lượt đó (theo thứ tự dirs; phần tử cuối = ưu tiên cao nhất). */
function indexOrigins(dirs) {
  const idx = new Map();
  for (const d of dirs) {
    for (const r of loadResults(d)) {
      const k = `${r.id}|${r.timing?.startedAt}`;
      if (!idx.has(k)) idx.set(k, []);
      idx.get(k).push(path.basename(d));
    }
  }
  return idx;
}

// ---------------------------------------------------------------- video
/** Tách các khối JSON in ra của video.mjs trong <wave>.log: id (từ đường dẫn video), recordMs, startedAt. */
export function parseVideoLog(text) {
  const out = new Map();
  const parts = String(text).split(/(?="flowExit")/);
  for (const p of parts.slice(1)) {
    const id = /videos[\\/]+([a-z0-9-]+)[\\/]+rec-/i.exec(p.replace(/\\\\/g, '\\'))?.[1];
    if (!id) continue;
    const rec = /"recordMs":\s*(\d+)/.exec(p);
    const st = /"startedAt":\s*"([^"]+)"/.exec(p);
    out.set(id, { recordMs: rec ? Number(rec[1]) : null, startedAt: st?.[1] ?? null });
  }
  return out;
}

export function loadGfxBaseline(file = BASELINE_GFX) {
  return tryJson(file) ?? {};
}

/** Dữ liệu video mới nhất của một id catalog (type=video); null nếu không có gfxinfo lẫn sổ. */
export function loadVideoFor(id, qaOut, ctx) {
  let best = null;
  if (fs.existsSync(qaOut)) {
    for (const e of fs.readdirSync(qaOut, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const dir = path.join(qaOut, e.name, 'videos', id);
      const g = path.join(dir, 'gfxinfo.json');
      if (!fs.existsSync(g)) continue;
      const mt = fs.statSync(g).mtimeMs;
      if (!best || mt > best.mtimeMs) best = { wave: e.name, dir, gfxFile: g, mtimeMs: mt };
    }
  }
  const waveBase = best?.wave.replace(/-video$/, '');
  // Sổ trạng thái video: ưu tiên sổ của wave quay (X-video -> X), sau đó sổ có lượt chạy mới nhất chứa id.
  let led = null;
  let ledWave = null;
  const pickLed = (w) => { const v = ctx.ledgers.get(w)?.video?.[id]; if (v) { led = v; ledWave = w; } return !!v; };
  if (!(best && (pickLed(best.wave) || pickLed(waveBase)))) {
    const last = (w) => Math.max(0, ...(ctx.ledgers.get(w).runs ?? []).map((r) => Date.parse(r.endedAt ?? r.startedAt) || 0));
    const ws = [...ctx.ledgers.keys()].filter((w) => ctx.ledgers.get(w)?.video?.[id]).sort((a, b) => last(b) - last(a));
    if (ws.length) pickLed(ws[0]);
  }
  if (!best && !led) return null;
  const v = { id, wave: best?.wave ?? ledWave, ledgerWave: ledWave, ledger: led ?? null };
  if (best) {
    const g = tryJson(best.gfxFile);
    v.gfx = g?.info ?? null;
    v.sheets = fs.readdirSync(best.dir).filter((f) => /^sheet-\d+-\d+\.png$/.test(f)).sort().map((f) => path.join(best.dir, f));
    v.recordings = fs.readdirSync(best.dir).filter((f) => /^rec-\d+\.mp4$/.test(f)).length;
    const logf = path.join(qaOut, `${best.wave}.log`);
    const lg = fs.existsSync(logf) ? parseVideoLog(readTextAuto(logf)).get(id) : null;
    v.recordMs = lg?.recordMs ?? null;
    v.startedAt = lg?.startedAt ?? new Date(best.mtimeMs).toISOString();
    const base = ctx.baselineGfx?.[id] ?? ctx.baselineGfx?.default ?? null;
    v.baseline = base;
    v.baselineKey = ctx.baselineGfx?.[id] ? id : base ? 'default' : null;
  } else v.startedAt = null;
  v.build = resolveBuild({ fingerprintId: led?.runFingerprint, startedAt: v.startedAt, wave: ledWave ?? v.wave }, ctx);
  return v;
}

// ---------------------------------------------------------------- phân loại
const NORM = { pass: 'pass', fail: 'fail', review: 'review', 'infra-error': 'infra' };

export function classify(status, build, id, cfg) {
  const s = NORM[status] ?? 'review';
  if (s !== 'pass') return { state: s, valid: null };
  if (build.current) return { state: 'pass-current', valid: null };
  const v = cfg.validOld.get(id);
  return v ? { state: 'pass-old-valid', valid: v } : { state: 'pass-old-rerun', valid: null };
}

const STATE_LABEL = {
  'pass-current': 'PASS',
  'pass-old-valid': 'PASS (bản cũ, hợp lệ)',
  'pass-old-rerun': 'PASS bản cũ - CẦN CHẠY LẠI',
  fail: 'FAIL',
  review: 'REVIEW',
  infra: 'INFRA (lỗi hạ tầng)',
  missing: 'CHƯA CÓ',
};

function failNote(r) {
  const notes = [];
  for (const c of r.checks ?? []) if (c.pass === false) notes.push(c.id);
  for (const sn of r.snapshots ?? []) for (const c of sn.checks ?? []) if (c.pass === false) notes.push(`${sn.step}:${c.id}`);
  if (r.flowOk === false) notes.push(`flow lỗi: ${String(r.flowError ?? '').split('\n').slice(-1)[0].slice(0, 100)}`);
  return notes.join(', ');
}

// ---------------------------------------------------------------- bot / leak
export function readBotJson(file) {
  if (!file || !fs.existsSync(file)) return null;
  const j = tryJson(file);
  if (!j) return null;
  return { file, mtime: fs.statSync(file).mtime.toISOString(), pass: j.pass === true, phases: (j.phases ?? []).map((p) => ({ mode: p.mode, events: p.events, taps: p.taps, seed: p.seed, rate: p.rate, targets: p.targets, elapsedMs: p.elapsedMs, alive: p.alive, crashes: (p.crashes ?? []).length })) };
}
export function readLeak(file) {
  if (!file || !fs.existsSync(file)) return null;
  const t = readTextAuto(file);
  return { file, mtime: fs.statSync(file).mtime.toISOString(), ok: /LEAK-CHECK OK/.test(t) };
}

// ---------------------------------------------------------------- rà catalog
function gitShort(args) {
  const r = spawnSync('git', args, { cwd: REPO, encoding: 'utf8', timeout: 30_000 });
  return (r.stdout || '').trim();
}
function runCheck(script) {
  const r = spawnSync(process.execPath, [path.join(REPO, 'tools', 'qa', script)], { cwd: REPO, encoding: 'utf8', timeout: 90_000 });
  const out = `${r.stdout || ''}${r.stderr || ''}`.split(/\r?\n/).filter((l) => l.trim() && !/DeprecationWarning|--trace-deprecation/.test(l));
  const errors = out.filter((l) => /^\(\d[a-z]?\)|^\[[a-z0-9-]+\]/.test(l));
  return { ok: r.status === 0, exit: r.status, tail: out.slice(-1), errors, warnCount: out.filter((l) => /^cảnh báo:/.test(l)).length };
}

// ---------------------------------------------------------------- contact sheet
const clearSheets = (dir) => { if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (/^(sheet|video)-.*\.jpg$/.test(f)) fs.rmSync(path.join(dir, f)); };
const dirBytes = (dir, re) => fs.readdirSync(dir).filter((f) => re.test(f)).reduce((a, f) => a + fs.statSync(path.join(dir, f)).size, 0);
const ATTEMPTS = [
  { thumbW: 480, quality: 75, vidW: 1440 },
  { thumbW: 400, quality: 70, vidW: 1280 },
  { thumbW: 360, quality: 65, vidW: 1100 },
  { thumbW: 320, quality: 60, vidW: 960 },
  { thumbW: 280, quality: 55, vidW: 800 },
  { thumbW: 240, quality: 50, vidW: 640 },
  { thumbW: 200, quality: 45, vidW: 480 },
];

/**
 * images: [{id, file}] (đã theo thứ tự ổn định); videoSheets: [{id, file}]. Ghi sheet-NN.jpg + video-<id>.jpg vào dir, hạ chất lượng dần tới khi tổng <= budgetBytes.
 * Trả {sheets:[{file, ids}], videoSheets:[{file,id}], bytes, budgetBytes, overBudget, attempt}.
 */
export async function buildSheets({ images, videoSheets, dir, budgetBytes }) {
  fs.mkdirSync(dir, { recursive: true });
  let res = null;
  for (let a = 0; a < ATTEMPTS.length; a++) {
    const at = ATTEMPTS[a];
    clearSheets(dir);
    const written = images.length ? await makeSheets(images.map((i) => i.file), dir, 'sheet', { format: 'jpeg', quality: at.quality, thumbW: at.thumbW }) : [];
    const sheets = written.map((f, k) => ({ file: path.basename(f), ids: [...new Set(images.slice(k * MAX_PER_SHEET, (k + 1) * MAX_PER_SHEET).map((i) => i.id))] }));
    const vids = [];
    for (const v of videoSheets) {
      const name = `video-${v.id}.jpg`;
      await sharp(v.file).resize({ width: at.vidW, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: at.quality, mozjpeg: true }).toFile(path.join(dir, name));
      vids.push({ file: name, id: v.id, source: path.basename(v.file) });
    }
    const bytes = dirBytes(dir, /^(sheet|video)-.*\.jpg$/);
    res = { sheets, videoSheets: vids, bytes, budgetBytes, overBudget: bytes > budgetBytes, attempt: a + 1, thumbW: at.thumbW, quality: at.quality };
    if (!res.overBudget) break;
  }
  return res;
}

function pickShots(r) {
  const shots = (r.shots ?? []).filter((f) => /\.png$/i.test(f));
  const final = shots.find((f) => /__final\.png$/.test(f));
  const mid = shots.find((f) => /__mid-ready\.png$/.test(f));
  let list = [final, mid].filter(Boolean);
  if (!list.length && shots.length) list = [shots[shots.length - 1]];
  const ok = list.filter((f) => fs.existsSync(f));
  return { files: ok, missing: list.length - ok.length };
}

// ---------------------------------------------------------------- gom
export async function collect(opts = {}) {
  const qaOut = path.resolve(opts.qaOut ?? path.join(REPO, '.qa-out'));
  const outDir = path.resolve(opts.outDir ?? DEFAULT_OUT);
  const cfg = opts.config ? (opts.config.validOld instanceof Map ? opts.config : normalizeConfig(opts.config)) : loadConfig(opts.configFile);
  const catalog = opts.catalog ?? loadCatalog();
  const catIds = new Set(catalog.map((s) => s.id));
  const warnings = [];
  const warn = (m) => warnings.push(m);

  const builds = loadBuilds(qaOut);
  const ledgers = loadLedgers(qaOut);
  const current = currentBuild(builds, cfg);
  if (!current.md5) warn('Không xác định được bản app hiện tại (thiếu bundleMd5 trong build-log.jsonl và currentBundleMd5): mọi PASS sẽ bị coi là bản cũ/không xác định.');
  const ctx = { builds, ledgers, current, baselineGfx: opts.baselineGfx ?? loadGfxBaseline() };

  const dirs = listWaveDirs(qaOut, cfg, opts.waves);
  if (!dirs.length) warn(`Không có thư mục wave nào có results/ trong ${qaOut}`);
  const origins = indexOrigins(dirs);
  const merged = mergeWaveDirs(dirs);
  const byId = new Map(merged.results.map((r) => [r.id, r]));

  const unknown = merged.results.filter((r) => !catIds.has(r.id)).map((r) => r.id);
  if (unknown.length) warn(`${unknown.length} id có kết quả nhưng KHÔNG có trong catalog hiện tại (bỏ qua): ${unknown.join(', ')}`);
  for (const [id, v] of cfg.validOld) if (!catIds.has(id)) warn(`final-provenance.yaml: id "${id}" (nhóm "${v.group}") không có trong catalog.`);

  const rows = [];
  const imageList = [];
  for (const s of catalog) {
    const row = { id: s.id, type: s.type ?? 'snap', title: s.title };
    if (s.type === 'video') {
      const v = loadVideoFor(s.id, qaOut, ctx);
      row.video = v;
      if (v?.ledger) {
        Object.assign(row, classify(v.ledger.status, v.build, s.id, cfg), { wave: v.wave, startedAt: v.startedAt, build: v.build });
        row.note = v.gfx ? `gfx ${String(v.gfx.status ?? '?').toUpperCase()}: janky ${v.gfx.jankyPct}%, p90 ${v.gfx.p90}ms` : 'chưa có gfxinfo';
        rows.push(row);
        continue;
      }
      if (!byId.get(s.id)) {
        row.state = 'missing';
        row.note = v?.gfx ? 'có gfxinfo nhưng KHÔNG có trạng thái trong sổ runs.json' : 'chưa có dữ liệu video';
        rows.push(row);
        continue;
      }
      // video không có sổ nhưng có results (hiếm): xử lý như snap bên dưới
    }
    const r = byId.get(s.id);
    if (!r) { row.state = 'missing'; row.note = 'chưa có kết quả ở bất kỳ wave nào'; rows.push(row); continue; }
    const cand = origins.get(`${r.id}|${r.timing?.startedAt}`);
    const wave = cand?.[cand.length - 1] ?? '?';
    const build = resolveBuild({ fingerprintId: r.runFingerprint, startedAt: r.timing?.startedAt, wave }, ctx);
    Object.assign(row, classify(r.status, build, s.id, cfg), { wave, startedAt: r.timing?.startedAt ?? null, build, device: r.device });
    row.note = r.status === 'pass' ? '' : failNote(r);
    const flaky = (r.attempts ?? []).filter((a) => !a.priorRun).length > 1 && r.status === 'pass';
    if (flaky) row.note = `PASS nhờ chạy lại (flaky)${row.note ? `; ${row.note}` : ''}`;
    const pk = pickShots(r);
    if (pk.missing) warn(`${s.id}: ${pk.missing} ảnh đại diện không còn trên đĩa`);
    if (!pk.files.length) warn(`${s.id}: không có ảnh để đưa vào contact sheet`);
    for (const f of pk.files) imageList.push({ id: s.id, file: f });
    rows.push(row);
  }

  const total = rows.length;
  const cnt = (st) => rows.filter((r) => r.state === st).length;
  const counts = {
    total,
    passCurrent: cnt('pass-current'),
    passOldValid: cnt('pass-old-valid'),
    passOldRerun: cnt('pass-old-rerun'),
    fail: cnt('fail'),
    review: cnt('review'),
    infra: cnt('infra'),
    missing: cnt('missing'),
  };
  counts.pass = counts.passCurrent + counts.passOldValid + counts.passOldRerun;
  const rerun = rows.filter((r) => r.state === 'pass-old-rerun').map((r) => r.id);
  if (rerun.length) warn(`CẢNH BÁO: ${rerun.length} kịch bản PASS ở BẢN CŨ mà KHÔNG nằm trong danh sách hợp lệ (tests/qa/final-provenance.yaml) -> CẦN CHẠY LẠI: ${rerun.join(', ')}`);
  const waveWins = {};
  for (const r of rows) if (r.wave) waveWins[r.wave] = (waveWins[r.wave] ?? 0) + 1;

  // video
  const videos = rows.filter((r) => r.type === 'video' && r.video).map((r) => ({ id: r.id, state: r.state, ...r.video }));
  const videoSheets = [];
  for (const v of videos) {
    if (v.sheets?.length) videoSheets.push({ id: v.id, file: v.sheets[Math.floor((v.sheets.length - 1) / 2)] });
    else if (v.gfx) warn(`${v.id}: không có sheet video để đưa vào báo cáo`);
  }

  // bot
  const dBot = path.join(qaOut, 'final-inputs');
  const bot = {
    monkey: readBotJson(opts.monkey ?? path.join(dBot, 'monkey.json')),
    stress: readBotJson(opts.stress ?? path.join(dBot, 'stress.json')),
    leak: readLeak(opts.leak ?? path.join(dBot, 'leak.log')),
  };
  for (const k of ['monkey', 'stress', 'leak']) if (!bot[k]) warn(`Thiếu dữ liệu ${k} (đặt vào .qa-out/final-inputs/ hoặc --${k}).`);

  // rà catalog T162
  const catHash = opts.catalogHash ?? catalogHash();
  const review = {
    catalogHash: catHash,
    toolsHash: opts.toolsHash ?? `${gitShort(['log', '-1', '--format=%h', '--', 'tools/qa']) || 'untracked'}${gitShort(['status', '--porcelain', '--', 'tools/qa']) ? '+dirty' : ''}`,
    head: opts.head ?? gitShort(['rev-parse', '--short', 'HEAD']),
    validate: opts.catalogChecks === false ? null : runCheck('validate-scenarios.mjs'),
    coverage: opts.catalogChecks === false ? null : runCheck('coverage.mjs'),
    allCovered: rows.every((r) => r.state !== undefined),
    missingIds: rows.filter((r) => r.state === 'missing').map((r) => r.id),
    catalogCount: catalog.length,
  };
  if (review.validate && !review.validate.ok) warn('qa:validate KHÔNG đạt (xem mục Rà catalog).');
  if (review.coverage && !review.coverage.ok) warn(`qa:coverage KHÔNG đạt: ${review.coverage.errors.join(' | ') || review.coverage.tail.join(' ')}`);
  let gameTypes = null;
  try { gameTypes = registeredGameTypes().length; } catch { /* không đọc được registry */ }

  // sheets
  let sheetInfo = null;
  if (opts.sheets !== false) {
    sheetInfo = await buildSheets({ images: imageList, videoSheets, dir: path.join(outDir, 'sheets'), budgetBytes: Math.round((opts.budgetMb ?? 4.5) * 1024 * 1024) });
    if (sheetInfo.overBudget) warn(`Sheets ${(sheetInfo.bytes / 1048576).toFixed(2)}MB vượt ngân sách ${(sheetInfo.budgetBytes / 1048576).toFixed(2)}MB ngay cả ở chất lượng thấp nhất.`);
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    catalog: { hash: catHash, count: catalog.length },
    toolsHash: review.toolsHash,
    head: review.head,
    currentBuild: current,
    counts,
    waves: dirs.map((d) => path.basename(d)),
    waveWins,
    scenarios: rows.map(({ video, ...r }) => ({ ...r, build: r.build ? { md5: r.build.md5, builtAt: r.build.builtAt, current: r.build.current, label: r.build.label, source: r.build.source } : undefined })),
    videos: videos.map((v) => ({ id: v.id, state: v.state, wave: v.wave, status: v.ledger?.status ?? null, startedAt: v.startedAt, recordMs: v.recordMs, recordings: v.recordings, gfx: v.gfx, baseline: v.baseline, baselineKey: v.baselineKey, build: v.build?.label })),
    bot,
    review: { ...review, gameTypes },
    sheets: sheetInfo,
    unknownIds: unknown,
    needRerun: rerun,
    warnings,
  };
  const md = renderReport(summary, { qaOut, cfg });
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'report.md'), md);
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  return summary;
}

// ---------------------------------------------------------------- báo cáo
export function renderReport(sm, { cfg }) {
  const c = sm.counts;
  const L = [];
  const cur = sm.currentBuild;
  L.push(`# Báo cáo QA-FINAL (T156) — ${sm.generatedAt.slice(0, 10)}`, '');
  L.push('Báo cáo GOM kết quả PASS mới nhất của từng kịch bản (KHÔNG chạy lại toàn bộ catalog), kèm nguồn gốc (wave, thời điểm, bản app). Sinh bởi `npm run qa:collect` (`tools/qa/final-collect.mjs`).', '');
  L.push(`- Catalog: \`tests/qa/scenarios.yaml\` @ ${sm.catalog.hash} (${sm.catalog.count} kịch bản)  |  công cụ \`tools/qa\` @ ${sm.toolsHash}  |  HEAD ${sm.head}`);
  L.push(`- Bản app hiện tại: bundleMd5 ${cur.md5 ? `\`${cur.md5.slice(0, 8)}...\`` : 'không xác định'}${cur.at ? ` (build ${isoMin(cur.at)})` : ''}`);
  L.push(`- Nguồn: ${sm.waves.length} thư mục wave quét; số kịch bản lấy từ mỗi wave: ${Object.entries(sm.waveWins).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', ') || '-'}`, '');

  L.push('## Tóm tắt', '');
  L.push('| Chỉ số | Số lượng |', '|---|---|');
  L.push(`| Tổng kịch bản catalog | ${c.total} |`);
  L.push(`| PASS (tổng) | ${c.pass} (${pct(c.pass, c.total)}) |`);
  L.push(`| &nbsp;&nbsp;PASS trên bản hiện tại | ${c.passCurrent} |`);
  L.push(`| &nbsp;&nbsp;PASS ở bản cũ, còn hợp lệ (theo \`final-provenance.yaml\`) | ${c.passOldValid} |`);
  L.push(`| &nbsp;&nbsp;PASS ở bản cũ, KHÔNG nằm trong danh sách hợp lệ (CẦN CHẠY LẠI) | ${c.passOldRerun} |`);
  L.push(`| FAIL | ${c.fail} |`, `| REVIEW (cần xem lại R15) | ${c.review} |`, `| Lỗi hạ tầng (infra) | ${c.infra} |`, `| CHƯA CÓ kết quả | ${c.missing} |`, '');
  if (sm.warnings.length) {
    L.push('### CẢNH BÁO', '', ...sm.warnings.map((w) => `- ${w}`), '');
  }
  const bad = sm.scenarios.filter((r) => ['fail', 'review', 'infra', 'missing', 'pass-old-rerun'].includes(r.state));
  if (bad.length) {
    L.push('### Kịch bản chưa đạt / chưa có / cần chạy lại', '', '| Kịch bản | Trạng thái | Wave | Bản app | Ghi chú |', '|---|---|---|---|---|');
    for (const r of bad) L.push(`| ${r.id} | ${STATE_LABEL[r.state]} | ${r.wave ?? '-'} | ${esc(r.build?.label ?? '-')} | ${esc(r.note)} |`);
    L.push('');
  }

  // PASS bản cũ
  const old = sm.scenarios.filter((r) => r.state === 'pass-old-valid' || r.state === 'pass-old-rerun');
  L.push('## PASS ở bản cũ', '');
  if (!old.length) L.push('Không có.', '');
  else {
    L.push(`${old.length} kịch bản có PASS mới nhất ở bản app cũ. Chỉ id nằm trong \`tests/qa/final-provenance.yaml\` được coi là còn hợp lệ, theo căn cứ ghi ở nhóm; các id còn lại bị đánh dấu CẦN CHẠY LẠI (không giấu).`, '');
    for (const g of cfg.groups) {
      const ids = old.filter((r) => r.state === 'pass-old-valid' && g.ids.includes(r.id));
      if (ids.length) L.push(`- **${g.name}** (${ids.length}): ${ids.map((r) => r.id).join(', ')}`, `  - Căn cứ: ${g.reason}`);
    }
    const rr = old.filter((r) => r.state === 'pass-old-rerun');
    L.push('', `- **CẦN CHẠY LẠI (${rr.length})**: ${rr.map((r) => `${r.id} (${r.build?.label})`).join(', ') || 'không có'}`, '');
  }

  // bảng chính
  L.push('## Bảng kịch bản và nguồn gốc', '', '| # | Kịch bản | Loại | Trạng thái | Wave | Thời điểm chạy | Bản app | Ghi chú |', '|---|---|---|---|---|---|---|---|');
  sm.scenarios.forEach((r, i) => L.push(`| ${i + 1} | ${r.id} | ${r.type} | ${STATE_LABEL[r.state]} | ${r.wave ?? '-'} | ${r.startedAt ? isoMin(r.startedAt) : '-'} | ${esc(r.build?.label ?? '-')} | ${esc(r.note)} |`));
  L.push('');

  // video
  L.push('## Video / độ mượt (R13 tương đối)', '');
  if (!sm.videos.length) L.push('Chưa có dữ liệu video.', '');
  else {
    L.push('| Clip | Trạng thái flow | recordMs | gfx | janky% | p90 (ms) | n khung | Baseline (janky%/p90) | Bản app |', '|---|---|---|---|---|---|---|---|---|');
    for (const v of sm.videos) {
      const g = v.gfx;
      const b = v.baseline;
      L.push(`| ${v.id} | ${v.status ?? '?'} | ${v.recordMs ?? '-'} | ${g ? String(g.status).toUpperCase() : '-'} | ${g?.jankyPct ?? '-'} | ${g?.p90 ?? '-'} | ${g?.total ?? '-'} | ${b ? `${b.jankyPct}/${b.p90} (${v.baselineKey})` : 'không có'} | ${esc(v.build)} |`);
    }
    L.push('', 'R13 trên emulator chỉ so TƯƠNG ĐỐI với `tools/qa/baseline-gfx.json` (WARN khi xấu hơn >25%, không chặn). `baseline-gfx.json` chưa có khoá riêng cho màn video (đang dùng `default` = khoá của game count-correct), nên WARN ở bảng trên chưa có ý nghĩa pass/fail; số tuyệt đối chờ Galaxy A22 thật (H6).', '');
  }

  // bot
  L.push('## Monkey / stress / rò rỉ', '');
  const fmtBot = (name, b) => (b ? `- ${name}: ${b.pass ? 'PASS' : 'FAIL'} — ${b.phases.map((p) => `${p.mode}${p.events ? ` ${p.events} sự kiện, seed ${p.seed}` : ''}${p.taps ? ` ${p.taps} chạm (${p.rate}/s, ${p.targets} điểm chạm)` : ''}, ${p.crashes} crash, app ${p.alive ? 'còn sống' : 'CHẾT'}`).join('; ')} (file ${b.mtime.slice(0, 16)}Z)` : `- ${name}: CHƯA CÓ dữ liệu`);
  L.push(fmtBot('Monkey (R14)', sm.bot.monkey), fmtBot('Stress (R14)', sm.bot.stress));
  L.push(sm.bot.leak ? `- \`qa:leak\` (bản release không INTERNET, không lộ bí mật): ${sm.bot.leak.ok ? 'OK' : 'KHÔNG OK'} (log ${sm.bot.leak.mtime.slice(0, 16)}Z)` : '- `qa:leak`: CHƯA CÓ dữ liệu', '');

  // rà catalog
  const rv = sm.review;
  L.push('## Rà catalog (T162)', '');
  L.push(`- (a) \`node tools/qa/validate-scenarios.mjs\`: ${rv.validate ? (rv.validate.ok ? `OK — ${rv.validate.tail.slice(-1)[0] ?? ''}` : `KHÔNG ĐẠT (exit ${rv.validate.exit}): ${esc([...rv.validate.errors, ...rv.validate.tail].join(' | '))}`) : 'bỏ qua (--no-catalog-check)'}`);
  L.push(`- (b) \`npm run qa:coverage\`: ${rv.coverage ? (rv.coverage.ok ? `OK — ${rv.coverage.tail.slice(-1)[0] ?? ''}` : `KHÔNG ĐẠT (exit ${rv.coverage.exit}): ${esc(rv.coverage.errors.join(' | ') || rv.coverage.tail.join(' '))}; kèm ${rv.coverage.warnCount} cảnh báo phụ (flow mồ côi...)`) : 'bỏ qua (--no-catalog-check)'}`);
  L.push(`- (c) Mọi id catalog đều có kết quả hoặc nằm trong danh sách "chưa có": ${rv.missingIds.length ? `${rv.missingIds.length} id CHƯA CÓ: ${rv.missingIds.join(', ')}` : 'đủ, không id nào thiếu'} (catalog ${rv.catalogCount} = ${sm.scenarios.length} dòng bảng ${rv.catalogCount === sm.scenarios.length ? 'khớp' : 'LỆCH'}).`);
  L.push(`- (d) Hash catalog \`tests/qa/scenarios.yaml\`: ${rv.catalogHash}${String(rv.catalogHash).includes('dirty') ? ' — CHƯA commit' : ''}; \`tools/qa\`: ${rv.toolsHash}; HEAD ${rv.head}.`);
  if (rv.gameTypes != null) L.push(`- Game đã đăng ký trong \`src/games/index.ts\`: ${rv.gameTypes}.`);
  L.push('');

  // sheets
  L.push('## Contact sheets (R16 — chờ người xem)', '');
  if (!sm.sheets) L.push('Không tạo (--no-sheets).', '');
  else {
    const s = sm.sheets;
    L.push(`Tổng ${(s.bytes / 1048576).toFixed(2)}MB / ngân sách ${(s.budgetBytes / 1048576).toFixed(2)}MB (JPEG q${s.quality}, ảnh ${s.thumbW}px, lần thử ${s.attempt}). Thư mục \`sheets/\`. Mỗi kịch bản 1-2 ảnh (\`__final\`, \`__mid-ready\`); nhãn trên ảnh là \`<id>__<bước>\`.`, '');
    for (const x of s.sheets) L.push(`- \`sheets/${x.file}\`: ${x.ids.join(', ')}`);
    for (const x of s.videoSheets) L.push(`- \`sheets/${x.file}\`: ${x.id} (sheet giữa clip: ${x.source})`);
    L.push('');
  }

  // cần quyết
  L.push('## Cần người dùng quyết', '');
  let n = 1;
  const gfxWarn = sm.videos.filter((v) => v.gfx?.status === 'warn');
  if (sm.videos.length) L.push(`${n++}. **Baseline độ mượt cho màn video** chưa có (\`tools/qa/baseline-gfx.json\` chỉ có \`count-correct\` và \`default\`: janky 11.82%, p90 34ms). ${gfxWarn.length ? `Hiện ${gfxWarn.length}/${sm.videos.length} clip WARN (janky ${Math.min(...gfxWarn.map((v) => v.gfx.jankyPct))}-${Math.max(...gfxWarn.map((v) => v.gfx.jankyPct))}%, p90 ${Math.min(...gfxWarn.map((v) => v.gfx.p90))}-${Math.max(...gfxWarn.map((v) => v.gfx.p90))}ms) vì so với baseline của game đếm trên emulator phần mềm.` : ''} Quyết: nhận số đo video làm baseline riêng (\`qa:video --save-baseline\`) hay chờ số tuyệt đối trên A22 (H6). Script KHÔNG tự sửa baseline.`);
  L.push(`${n++}. **Duyệt contact sheet R16**: xem \`sheets/*.jpg\` (chữ không cắt, nút không chồng, ảnh không viền nền, không lỗi bố cục) rồi ghi nhận xét; người/agent chưa chấm R16 cho bản này.`);
  const rv2 = sm.scenarios.filter((r) => r.state === 'review');
  if (rv2.length) L.push(`${n++}. **REVIEW (${rv2.length})** cần xem lại pixel diff R15: ${rv2.map((r) => r.id).join(', ')}.`);
  const fl = sm.scenarios.filter((r) => r.state === 'fail');
  if (fl.length) L.push(`${n++}. **FAIL (${fl.length})** cần xử lý/quyết định: ${fl.map((r) => `${r.id} (${r.note})`).join('; ')}.`);
  if (sm.needRerun.length) L.push(`${n++}. **PASS bản cũ cần chạy lại (${sm.needRerun.length})**: ${sm.needRerun.join(', ')} — chạy lại hay chấp nhận.`);
  if (sm.counts.missing) L.push(`${n++}. **Chưa có kết quả (${sm.counts.missing})**: ${sm.scenarios.filter((r) => r.state === 'missing').map((r) => r.id).join(', ')}.`);
  L.push(`${n++}. Mục còn mở từ báo cáo QA0 (\`qa/qa0-report.md\`): ảnh "quả bóng" bài toys giống mascot; phong cách số 4/5/6 không đồng nhất giữa các bài numbers và sticker chữ Y; nút Home/Back có làm đậm hơn cho phụ huynh không; thẩm mỹ màn chúc mừng 3 cột.`);
  L.push('');

  // chưa kiểm chứng
  L.push('## Chưa kiểm chứng', '', 'Những điều QA tự động trên emulator KHÔNG khẳng định được (nêu thẳng để không hiểu nhầm là đã kiểm):', '');
  L.push('- Nghe thật âm thanh: sfx mới (item animals) và âm thanh/lời trong 3 clip bài hát; QA chỉ kiểm hình ảnh/sự kiện (H2 nghe `.qa-out/voice/review.mp3`, H1 nghe trên máy thật).');
  L.push('- R13 tuyệt đối (janky < 5%, p90 < 20ms) trên Galaxy A22 thật: emulator phần mềm chỉ cho số tương đối (H6).');
  L.push('- Hiệu ứng cúp mờ -> sáng (và các hiệu ứng chuyển động khác): kịch bản chụp trạng thái tĩnh, chưa có kiểm tự động cho độ sáng/chuyển động; cần mắt người xem trên sheet/máy.');
  L.push(`- Phủ 12 loại game bằng bé chơi thật: mới qua kịch bản catalog${sm.review.gameTypes != null ? ` (${sm.review.gameTypes} game đăng ký trong registry)` : ''}, chưa có xác nhận bé chơi từng loại (H3, SC-002/004/009/013).`);
  L.push('- Bố cục 360dp: chỉ kiểm hồ sơ `a22` (720x1600 density 320 = 800x360dp, landscape) và `native`; chưa kiểm cỡ màn nhỏ hơn hoặc máy thật.');
  L.push('- R11 (màn chuyển) chờ W3 (`TransitionScreen` chưa mount); R6 (cỡ chữ) cần lint T100; R2/R3/R5/R7 đo 0 mục tiêu ở vài kịch bản là N/A, không phải lỗi.');
  L.push(`- ${c.passOldValid} PASS ở bản cũ được coi là còn hợp lệ dựa trên SUY LUẬN từ danh sách thay đổi (nhóm trong \`final-provenance.yaml\`), KHÔNG được chạy lại trên bản hiện tại.`);
  L.push('- Monkey chỉ 1 seed (seed 1, 3000 sự kiện); stress chỉ có 1 điểm chạm (không đo được "đập loạn" nhiều vùng); chưa chạy trên thiết bị thật.');
  L.push('- Thời điểm monkey/stress/leak lấy theo mtime file đầu vào, không gắn với bản app cụ thể.');
  L.push('');
  return L.join('\n');
}

// ---------------------------------------------------------------- CLI
const HELP = `Dùng: node tools/qa/final-collect.mjs [tuỳ chọn]   (npm run qa:collect)
  --waves a,b,c        chỉ gom các wave này (tên trong .qa-out hoặc đường dẫn); mặc định tự quét .qa-out/*/results (trừ excludeWaves)
  --out <dir>          thư mục đầu ra (mặc định specs/001-learning-games-mvp/qa/final)
  --qa-out <dir>       thư mục .qa-out (mặc định <repo>/.qa-out)
  --budget-mb <n>      ngân sách dung lượng sheets (mặc định 4.5)
  --monkey/--stress <json>, --leak <log>   file kết quả bot/leak (mặc định .qa-out/final-inputs/{monkey.json,stress.json,leak.log})
  --config <yaml>      mặc định tests/qa/final-provenance.yaml
  --no-sheets          bỏ contact sheet; --no-catalog-check bỏ chạy validate/coverage
  --strict             thoát 3 nếu còn FAIL/REVIEW/infra/chưa có/PASS cũ cần chạy lại
Chỉ ghi vào --out (report.md, summary.json, sheets/*.jpg); chạy lại nhiều lần được.`;

if (process.argv[1] && process.argv[1].endsWith('final-collect.mjs')) {
  const a = process.argv.slice(2);
  const val = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  if (a.includes('--help') || a.includes('-h')) { console.log(HELP); process.exit(0); }
  const known = new Set(['--waves', '--out', '--qa-out', '--budget-mb', '--monkey', '--stress', '--leak', '--config', '--no-sheets', '--no-catalog-check', '--strict']);
  const bad = a.filter((x) => x.startsWith('--') && !known.has(x));
  if (bad.length) { console.error(`Cờ không hợp lệ: ${bad.join(' ')}\n${HELP}`); process.exit(2); }
  const budget = val('--budget-mb');
  const sm = await collect({
    qaOut: val('--qa-out'),
    outDir: val('--out'),
    waves: val('--waves')?.split(',').map((x) => x.trim()).filter(Boolean),
    budgetMb: budget ? Number(budget) : undefined,
    monkey: val('--monkey'),
    stress: val('--stress'),
    leak: val('--leak'),
    configFile: val('--config'),
    sheets: !a.includes('--no-sheets'),
    catalogChecks: !a.includes('--no-catalog-check'),
  });
  const c = sm.counts;
  console.log(`qa:collect: ${c.total} kịch bản | PASS ${c.pass} (hiện tại ${c.passCurrent}, cũ-hợp lệ ${c.passOldValid}, cũ-CẦN CHẠY LẠI ${c.passOldRerun}) | FAIL ${c.fail} | REVIEW ${c.review} | infra ${c.infra} | chưa có ${c.missing}`);
  console.log(`cảnh báo: ${sm.warnings.length}${sm.sheets ? ` | sheets ${(sm.sheets.bytes / 1048576).toFixed(2)}MB (${sm.sheets.sheets.length} sheet + ${sm.sheets.videoSheets.length} video, q${sm.sheets.quality}, ${sm.sheets.thumbW}px)` : ''}`);
  for (const w of sm.warnings) console.log(`  ! ${w}`);
  console.log(`đã ghi: ${path.join(path.resolve(val('--out') ?? DEFAULT_OUT), 'report.md')}`);
  if (a.includes('--strict') && (c.fail || c.review || c.infra || c.missing || c.passOldRerun)) process.exit(3);
}
