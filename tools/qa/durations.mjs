// Đo thời lượng bài (SC-013, T131) từ QA_EVT đã lưu bởi snap.mjs: .qa-out/<wave>/runs/<id>/qa-events.json.
// Dùng: node tools/qa/durations.mjs --wave <w1[,w2]> [--prefix lesson-slow-] [--out file.json] [--soft-sec 90] [--root .qa-out]
//       node tools/qa/durations.mjs <file-events.json|thư-mục-runs-id> ...
// Chỉ số thay thế (bot, emulator), KHÔNG phải thời gian bé thật (H3). Ngưỡng >90s/game chỉ là ghi chú, KHÔNG làm fail (exit 0 nếu đọc được >= 1 lượt).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeLessonDurations, summarizeDurations, formatTable, SOFT_GAME_SEC } from './lib/durations.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Parse tham số dòng lệnh (thuần). */
export function parseDurationsArgs(argv) {
  const o = { waves: [], prefix: 'lesson-slow-', out: undefined, softSec: SOFT_GAME_SEC, root: undefined, paths: [] };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const val = () => argv[++i];
    if (k === '--wave') o.waves.push(...String(val() ?? '').split(',').map((x) => x.trim()).filter(Boolean));
    else if (k === '--prefix') o.prefix = val() ?? '';
    else if (k === '--out') o.out = val();
    else if (k === '--soft-sec') o.softSec = Number(val()) || SOFT_GAME_SEC;
    else if (k === '--root') o.root = val();
    else if (!k.startsWith('--')) o.paths.push(k);
  }
  return o;
}

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));
}

/** Gom danh sách {id, file, wave?} cần đọc. */
function collect(o) {
  const root = path.resolve(o.root ?? path.join(REPO_ROOT, '.qa-out'));
  const items = [];
  for (const w of o.waves) {
    const runs = path.join(root, w, 'runs');
    if (!fs.existsSync(runs)) {
      console.warn(`cảnh báo: không có ${runs}`);
      continue;
    }
    for (const id of fs.readdirSync(runs).sort()) {
      if (o.prefix && !id.startsWith(o.prefix)) continue;
      const f = path.join(runs, id, 'qa-events.json');
      if (fs.existsSync(f)) items.push({ id, wave: w, file: f, status: statusOf(path.join(root, w, 'results', `${id}.json`)) });
    }
  }
  for (const p of o.paths) {
    const abs = path.resolve(p);
    const f = fs.existsSync(abs) && fs.statSync(abs).isDirectory() ? path.join(abs, 'qa-events.json') : abs;
    if (!fs.existsSync(f)) {
      console.warn(`cảnh báo: không có ${f}`);
      continue;
    }
    items.push({ id: path.basename(path.dirname(f)), file: f });
  }
  return items;
}

function statusOf(f) {
  try {
    return readJson(f).status;
  } catch {
    return undefined;
  }
}

function main() {
  const o = parseDurationsArgs(process.argv.slice(2));
  if (!o.waves.length && !o.paths.length) {
    console.error('Thiếu --wave <tên> hoặc đường dẫn file qa-events.json. Ví dụ: node tools/qa/durations.mjs --wave slow1 --out .qa-out/slow1/durations.json');
    process.exit(2);
  }
  const rows = [];
  for (const it of collect(o)) {
    try {
      const j = readJson(it.file);
      rows.push({ id: it.id, wave: it.wave, status: it.status, file: it.file, durations: computeLessonDurations(j) });
    } catch (e) {
      console.warn(`cảnh báo: không đọc được ${it.file}: ${e.message}`);
    }
  }
  if (!rows.length) {
    console.error('Không có lượt nào để đo (chưa chạy kịch bản hoặc bản snap.mjs cũ chưa ghi qa-events.json).');
    process.exit(1);
  }
  const summary = summarizeDurations(rows, { softSec: o.softSec });
  console.log(formatTable(rows, summary));
  if (o.out) {
    fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true });
    fs.writeFileSync(o.out, JSON.stringify({ generatedAt: new Date().toISOString(), rows: rows.map(({ file, ...r }) => ({ ...r, file: path.relative(REPO_ROOT, file) })), summary }, null, 2) + '\n', 'utf8');
    console.log(`đã ghi ${o.out}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
