// R7: tương phản chữ (WCAG) — cắt vùng bounds của node có chữ trong screenshot. Chữ lớn (cao >= 48dp) cần 3:1, còn lại 4.5:1.
import color from '../lib/color.cjs';
import hier from '../lib/hierarchy.cjs';
import { withTri } from './expect.mjs';

/** img: {data,width,height}; nodes: flatten. Node trong ảnh = bounds px (cùng hệ toạ độ màn hình). */
export function checkR7(nodes, img, density) {
  const v = [];
  let measured = 0;
  for (const n of nodes) {
    if (!n.bounds || !(n.text || '').trim() || /^(screen-|qa-)/.test(n.id)) continue;
    const r = color.regionContrast(img, n.bounds);
    if (!r) continue;
    measured++;
    const large = hier.rectDp(n.bounds, density).h >= 48;
    const need = large ? 3 : 4.5;
    if (r.ratio < need) v.push({ id: n.id, text: n.text, ratio: +r.ratio.toFixed(2), need });
  }
  return withTri({ id: 'R7', pass: v.length === 0, violations: v, info: {} }, measured);
}
