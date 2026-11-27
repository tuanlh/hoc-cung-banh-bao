// Màu & tương phản WCAG (thuần). Ảnh = {data: RGBA Buffer|Uint8Array, width, height}.
'use strict';

const lin = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
/** Độ chói tương đối WCAG của [r,g,b]. */
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
/** Tỉ lệ tương phản 1..21. */
function contrastRatio(c1, c2) {
  const a = luminance(c1);
  const b = luminance(c2);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Tương phản của một vùng chữ trong ảnh: nền = màu phổ biến nhất (lượng tử 4 bit/kênh),
 * chữ = màu xa nền nhất (khoảng cách RGB). Trả {ratio, bg, fg} hoặc null nếu vùng rỗng/đồng nhất.
 */
function regionContrast(img, rect) {
  const x1 = Math.max(0, Math.floor(rect.x1));
  const y1 = Math.max(0, Math.floor(rect.y1));
  const x2 = Math.min(img.width, Math.ceil(rect.x2));
  const y2 = Math.min(img.height, Math.ceil(rect.y2));
  if (x2 <= x1 || y2 <= y1) return null;
  const counts = new Map();
  const px = [];
  for (let y = y1; y < y2; y++) {
    for (let x = x1; x < x2; x++) {
      const i = (y * img.width + x) * 4;
      if (img.data[i + 3] < 128) continue;
      const c = [img.data[i], img.data[i + 1], img.data[i + 2]];
      px.push(c);
      const k = ((c[0] >> 4) << 8) | ((c[1] >> 4) << 4) | (c[2] >> 4);
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  if (!px.length) return null;
  let bestK = -1;
  let bestN = 0;
  for (const [k, n] of counts) {
    if (n > bestN) {
      bestN = n;
      bestK = k;
    }
  }
  const bg = [((bestK >> 8) & 15) * 17, ((bestK >> 4) & 15) * 17, (bestK & 15) * 17];
  let fg = null;
  let far = 0;
  for (const c of px) {
    const d = (c[0] - bg[0]) ** 2 + (c[1] - bg[1]) ** 2 + (c[2] - bg[2]) ** 2;
    if (d > far) {
      far = d;
      fg = c;
    }
  }
  if (!fg || far < 30 * 30) return null;
  return { ratio: contrastRatio(bg, fg), bg, fg };
}

module.exports = { luminance, contrastRatio, regionContrast };
