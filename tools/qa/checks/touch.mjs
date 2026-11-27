// R1–R3: vùng chạm (kích thước, số lượng, khe/chồng lấn). Đầu vào: nodes (hierarchy.flatten), density.
import hier from '../lib/hierarchy.cjs';
import { withTri } from './expect.mjs';

const { rectDp, rectGap, pxToDp, screenBounds } = hier;
const isTarget = (n) => /^target-/.test(n.id) && !/-box$/.test(n.id) && n.bounds;
const NAV = /^(icon-back|icon-home|back-button|home-button|parent-button)$/;

const out = (id, violations, info = {}) => ({ id, pass: violations.length === 0, violations, info });

/** R1: vùng chạm game >= 96dp (cả hai chiều); nút phụ (Back/Home/phụ huynh) >= 48dp. */
export function checkR1(nodes, density) {
  const v = [];
  for (const n of nodes) {
    if (!n.bounds) continue;
    const min = isTarget(n) ? 96 : NAV.test(n.id) ? 48 : 0;
    if (!min) continue;
    const d = rectDp(n.bounds, density);
    // Nút phụ: vùng chạm hiệu dụng = khung + hitSlop 12dp mỗi phía (rubric R1, theme.aux.hitSlop).
    const slop = !isTarget(n) ? 24 : 0;
    if (d.w + slop < min - 0.5 || d.h + slop < min - 0.5) v.push({ id: n.id, w: +d.w.toFixed(1), h: +d.h.toFixed(1), min });
  }
  return out('R1', v, { checked: nodes.filter((n) => isTarget(n) || NAV.test(n.id)).length });
}

/** R2: <= 4 vùng chạm game mỗi màn. target-zone-* là vùng THẢ của drag-match (bé chỉ kéo vật vào, không phải vùng chạm thêm;
 *  R3 cũng loại cặp vật kéo ↔ zone) nên không tính. */
export function checkR2(nodes) {
  const ids = [...new Set(nodes.filter((n) => isTarget(n) && !/^target-zone-/.test(n.id)).map((n) => n.id))];
  return withTri(out('R2', ids.length > 4 ? [{ count: ids.length, ids }] : [], { count: ids.length }), ids.length);
}

/** R3: khe >= 16dp giữa các vùng chạm; mọi vùng nằm trong màn. Bỏ qua cặp vật kéo ↔ vùng thả (target-zone-*). */
export function checkR3(nodes, density) {
  const v = [];
  const ts = nodes.filter(isTarget);
  const scr = screenBounds(nodes);
  for (const n of ts) {
    if (scr && (n.bounds.x1 < scr.x1 || n.bounds.y1 < scr.y1 || n.bounds.x2 > scr.x2 || n.bounds.y2 > scr.y2)) {
      v.push({ id: n.id, reason: 'ngoài màn' });
    }
  }
  for (let i = 0; i < ts.length; i++) {
    for (let j = i + 1; j < ts.length; j++) {
      const a = ts[i];
      const b = ts[j];
      if (a.id === b.id) continue;
      if (/^target-zone-/.test(a.id) !== /^target-zone-/.test(b.id)) continue;
      const gap = pxToDp(rectGap(a.bounds, b.bounds), density);
      if (gap < 16) v.push({ a: a.id, b: b.id, gapDp: +gap.toFixed(1) });
    }
  }
  return withTri(out('R3', v, { targets: ts.length }), ts.length);
}
