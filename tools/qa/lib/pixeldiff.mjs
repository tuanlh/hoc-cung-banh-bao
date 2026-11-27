// Logic thuần so pixel hai ảnh PNG đã giải mã (dùng bởi tools/qa/pixel-compare.mjs).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

export const PASS_LIMIT = 0.005; // = R15_THRESHOLD (0.5%)
export const FAIL_LIMIT = 0.05; // > 5% = fail; giữa hai ngưỡng = warn

/** Phân loại tỉ lệ khác (0..1) -> 'pass' | 'warn' | 'fail'. */
export function classify(ratio, pass = PASS_LIMIT, fail = FAIL_LIMIT) {
  if (ratio <= pass) return 'pass';
  return ratio <= fail ? 'warn' : 'fail';
}

/** So hai ảnh {width,height,data}. Khác kích thước -> {status:'fail', sizeMismatch:true}. */
export async function comparePng(a, b, { threshold = 0.1 } = {}) {
  if (a.width !== b.width || a.height !== b.height) {
    return { status: 'fail', sizeMismatch: true, ratio: 1, diffPixels: null, note: `khác kích thước ${a.width}x${a.height} vs ${b.width}x${b.height}`, diff: null };
  }
  const { default: pixelmatch } = await import('pixelmatch');
  const { PNG } = require('pngjs');
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold });
  const ratio = n / (a.width * a.height);
  return { status: classify(ratio), sizeMismatch: false, ratio, diffPixels: n, note: '', diff };
}

/** Ảnh diff: nền = ảnh `base` mờ (30%) trộn trắng, pixel khác tô đỏ (dựa vào cờ mask). */
export function overlayDiff(base, other) {
  const { PNG } = require('pngjs');
  const out = new PNG({ width: base.width, height: base.height });
  const px = base.width * base.height;
  for (let i = 0; i < px; i++) {
    const o = i * 4;
    const same = base.data[o] === other.data[o] && base.data[o + 1] === other.data[o + 1] && base.data[o + 2] === other.data[o + 2] && base.data[o + 3] === other.data[o + 3];
    out.data[o + 3] = 255;
    if (same) {
      for (let k = 0; k < 3; k++) out.data[o + k] = Math.round(base.data[o + k] * 0.3 + 255 * 0.7);
    } else {
      out.data[o] = 255; out.data[o + 1] = 0; out.data[o + 2] = 0;
    }
  }
  return out;
}
