// In bảng tiến độ của một wave đang/đã chạy từ .qa-out/<wave>/progress.json. Dùng: npm run qa:status -- <wave> [--out <dir>] [--json]
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './env.mjs';
import { formatStatusTable, PROGRESS_FILE } from './lib/progress.mjs';
import { readLatestCheckpoint, formatCheckpointStatus } from './lib/checkpoint.mjs';

export function readProgress(out, wave) {
  const f = path.join(out, wave, PROGRESS_FILE);
  if (!fs.existsSync(f)) throw new Error(`Chưa có ${f} (wave chưa chạy bằng qa:parallel, hoặc sai tên/--out).`);
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

function main() {
  const args = process.argv.slice(2);
  let out = path.join(REPO_ROOT, '.qa-out');
  let json = false;
  const pos = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out') out = path.resolve(args[++i]);
    else if (args[i] === '--json') json = true;
    else pos.push(args[i]);
  }
  if (!pos[0]) { console.error('Dùng: npm run qa:status -- <wave> [--out <dir>] [--json]'); process.exit(2); }
  try {
    const p = readProgress(out, pos[0]);
    const cp = readLatestCheckpoint(path.join(out, pos[0]));
    console.log(json ? JSON.stringify({ ...p, checkpoint: cp }, null, 2) : [formatStatusTable(p), '', ...formatCheckpointStatus(cp)].join('\n'));
  } catch (e) { console.error(e.message); process.exit(2); }
}

if (process.argv[1] && process.argv[1].endsWith('status.mjs')) main();
