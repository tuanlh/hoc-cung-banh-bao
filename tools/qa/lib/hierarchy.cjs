// Phân tích JSON của `maestro hierarchy` + đo đạc dp (thuần, không I/O). Dùng chung bởi checks/* và jest.
'use strict';

/** Bỏ dòng log phía trước/sau, lấy JSON object đầu tiên..cuối cùng của đầu ra `maestro hierarchy`. */
function extractJson(text) {
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Không tìm thấy JSON trong đầu ra maestro hierarchy');
  return JSON.parse(text.slice(a, b + 1));
}

/** "[x1,y1][x2,y2]" -> {x1,y1,x2,y2} hoặc null. */
function parseBounds(s) {
  const m = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(s || '');
  return m ? { x1: +m[1], y1: +m[2], x2: +m[3], y2: +m[4] } : null;
}

const truthy = (v) => v === true || v === 'true';

/**
 * Gói sở hữu node theo resource-id dạng `<pkg>:id/<tên>` (vd com.android.systemui:id/clock). `android:` (framework, vd
 * android:id/content) và id không có tiền tố gói (testID của RN) -> '' (không xác định, kế thừa từ node cha).
 */
function packageFromId(id) {
  const m = /^([A-Za-z_][\w.]*):/.exec(id || '');
  return m && m[1] !== 'android' ? m[1] : '';
}

/**
 * Duyệt cây {attributes, children} -> danh sách phẳng node {id,text,desc,bounds,clickable,enabled,depth,package}.
 * `package`: JSON của `maestro hierarchy` KHÔNG có thuộc tính package (đã kiểm) nên suy từ tiền tố resource-id rồi kế thừa
 * xuống cây con (nhãn icon launcher không có id nhưng nằm dưới node `...nexuslauncher:id/...`); '' = không xác định (thường là app).
 */
function flatten(root) {
  const out = [];
  const walk = (n, depth, parentPkg) => {
    if (!n || typeof n !== 'object') return;
    const a = n.attributes || n;
    const id = a['resource-id'] || a.resourceId || '';
    const pkg = a.package || packageFromId(id) || parentPkg;
    out.push({
      id,
      package: pkg,
      text: a.text || '',
      desc: a.accessibilityText || a['content-desc'] || '',
      bounds: parseBounds(a.bounds),
      clickable: truthy(a.clickable),
      enabled: a.enabled === undefined ? true : truthy(a.enabled),
      depth,
    });
    for (const c of n.children || []) walk(c, depth + 1, pkg);
  };
  walk(root, 0, '');
  return out;
}

const unescapeXml = (s) =>
  s.replace(/&(lt|gt|amp|quot|apos|#(\d+)|#x([0-9a-fA-F]+));/g, (m, n, d, h) =>
    d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[n]);

/** XML của `uiautomator dump` -> danh sách phẳng node cùng định dạng với flatten (depth theo độ lồng của <node>). */
function parseUiautomatorXml(xml) {
  const out = [];
  let depth = -1;
  const tagRe = /<(\/?)node\b([^>]*?)(\/?)>/g;
  let m;
  while ((m = tagRe.exec(xml || ''))) {
    const [, close, attrText, selfClose] = m;
    if (close) {
      depth--;
      continue;
    }
    depth++;
    const a = {};
    const attrRe = /([\w:-]+)="([^"]*)"/g;
    let x;
    while ((x = attrRe.exec(attrText))) a[x[1]] = unescapeXml(x[2]);
    out.push({
      id: a['resource-id'] || '',
      package: a.package || '', // uiautomator dump có package trên mọi node
      text: a.text || '',
      desc: a['content-desc'] || '',
      bounds: parseBounds(a.bounds),
      clickable: truthy(a.clickable),
      enabled: a.enabled === undefined ? true : truthy(a.enabled),
      depth,
    });
    if (selfClose) depth--;
  }
  return out;
}

/** px -> dp: dp = px * 160 / density. */
const pxToDp = (px, density) => (px * 160) / density;

/** Rect px -> {x,y,w,h} dp. */
function rectDp(b, density) {
  return {
    x: pxToDp(b.x1, density),
    y: pxToDp(b.y1, density),
    w: pxToDp(b.x2 - b.x1, density),
    h: pxToDp(b.y2 - b.y1, density),
  };
}

/** Khe giữa 2 hình chữ nhật (px): >=0 là khoảng cách, <0 là chồng lấn. */
function rectGap(a, b) {
  const gx = Math.max(a.x1 - b.x2, b.x1 - a.x2);
  const gy = Math.max(a.y1 - b.y2, b.y1 - a.y2);
  return Math.max(gx, gy);
}

/** Màn hình = bounds của node đầu tiên có bounds (gốc). */
function screenBounds(nodes) {
  const r = nodes.find((n) => n.bounds);
  return r ? r.bounds : null;
}

module.exports = { packageFromId, parseUiautomatorXml, extractJson, parseBounds, flatten, pxToDp, rectDp, rectGap, screenBounds };
