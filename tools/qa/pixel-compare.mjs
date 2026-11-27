// So pixel QA1 vs QA0 (T152): node tools/qa/pixel-compare.mjs [--a QA0] [--b QA1]
// Đọc .qa-out/<a|b>/runs/<id>/<id>__final.png; ghi .qa-out/<b>/pixel-diff.md + pixel-diff/<id>__diff.png.
// Không đụng tests/qa/baselines/. pass <=0.5% (R15), warn <=5%, fail >5% hoặc khác kích thước.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { readPng, R15_THRESHOLD } from './checks/pixel.mjs';
import { comparePng, overlayDiff, FAIL_LIMIT } from './lib/pixeldiff.mjs';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const A = arg('--a', 'QA0');
const B = arg('--b', 'QA1');
const root = path.resolve(import.meta.dirname, '..', '..', '.qa-out');

function listIds(run) {
  const dir = path.join(root, run, 'runs');
  if (!fs.existsSync(dir)) return new Set();
  return new Set(fs.readdirSync(dir).filter((id) => fs.existsSync(path.join(dir, id, `${id}__final.png`))));
}
const fin = (run, id) => path.join(root, run, 'runs', id, `${id}__final.png`);

const idsA = listIds(A);
const idsB = listIds(B);
const both = [...idsB].filter((i) => idsA.has(i)).sort();
const onlyA = [...idsA].filter((i) => !idsB.has(i)).sort();
const onlyB = [...idsB].filter((i) => !idsA.has(i)).sort();

const outDir = path.join(root, B, 'pixel-diff');
fs.mkdirSync(outDir, { recursive: true });

const rows = [];
for (const id of both) {
  const a = readPng(fin(A, id));
  const b = readPng(fin(B, id));
  const r = await comparePng(b, a);
  let diffFile = '';
  if (!r.sizeMismatch && r.diffPixels > 0) {
    diffFile = `pixel-diff/${id}__diff.png`;
    fs.writeFileSync(path.join(root, B, diffFile), PNG.sync.write(overlayDiff(b, a)));
  }
  rows.push({ id, pct: r.sizeMismatch ? null : +(r.ratio * 100).toFixed(3), status: r.status, note: r.note, diffFile });
}

const limit = `${R15_THRESHOLD * 100}%`;
const cnt = (s) => rows.filter((r) => r.status === s).length;
const lines = [
  `# So pixel ${B} vs ${A}`, '',
  `Ngưỡng: pass <= ${limit} (R15), warn <= ${FAIL_LIMIT * 100}%, fail > ${FAIL_LIMIT * 100}% hoặc khác kích thước. Ảnh diff: pixel khác tô đỏ trên nền ${B} mờ.`, '',
  '| id | % khác | ngưỡng | kết quả | diff |', '|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.id} | ${r.pct ?? 'n/a'} | ${limit} | ${r.status}${r.note ? ` (${r.note})` : ''} | ${r.diffFile || '-'} |`),
  '', '## Tổng kết',
  `- So được: ${rows.length} id; pass ${cnt('pass')}, warn ${cnt('warn')}, fail ${cnt('fail')}.`,
  `- Chỉ có ở ${A}: ${onlyA.join(', ') || '(không)'}`,
  `- Chỉ có ở ${B}: ${onlyB.join(', ') || '(không)'}`, '',
];
fs.writeFileSync(path.join(root, B, 'pixel-diff.md'), lines.join('\n'));
console.log(lines.join('\n'));
process.exitCode = cnt('fail') ? 1 : 0;
