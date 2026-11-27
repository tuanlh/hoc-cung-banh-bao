// R15: hồi quy pixel (pixelmatch vs baseline). Diff > 0.5% số điểm ảnh -> cần agent xem lại.
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

export const R15_THRESHOLD = 0.005;

export function readPng(file) {
  return PNG.sync.read(fs.readFileSync(file));
}

/** Trả {id:'R15', pass: true|false|null, ...}. pass=null khi chưa có baseline (không tính là đạt). */
export async function checkR15(actualFile, baselineFile, diffFile) {
  if (!fs.existsSync(baselineFile)) return { id: 'R15', pass: null, violations: [], info: { status: 'no-baseline', baseline: baselineFile } };
  const { default: pixelmatch } = await import('pixelmatch');
  const a = readPng(actualFile);
  const b = readPng(baselineFile);
  if (a.width !== b.width || a.height !== b.height) {
    return { id: 'R15', pass: false, violations: [{ reason: `khác kích thước ${a.width}x${a.height} vs ${b.width}x${b.height}` }], info: {} };
  }
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
  const ratio = n / (a.width * a.height);
  if (diffFile && n > 0) fs.writeFileSync(diffFile, PNG.sync.write(diff));
  const pass = ratio <= R15_THRESHOLD;
  return { id: 'R15', pass, violations: pass ? [] : [{ diffPct: +(ratio * 100).toFixed(3), limitPct: R15_THRESHOLD * 100 }], info: { diffPixels: n, diffPct: +(ratio * 100).toFixed(3) } };
}
