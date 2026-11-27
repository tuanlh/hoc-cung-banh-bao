// Helper thiết bị dùng chung cho snap/video/bot/drag: hierarchy qua Maestro, mật độ màn hình, chờ.
import fs from 'node:fs';
import path from 'node:path';
import hier from './hierarchy.cjs';
import { adb, run, getDisplay, MAESTRO_HIERARCHY_TIMEOUT_MS } from '../env.mjs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** `maestro hierarchy` -> {nodes, raw}. Ném lỗi nếu Maestro không trả JSON (KHÔNG dùng uiautomator dump). */
export function getHierarchy(serial) {
  const r = run('maestro', ['--device', serial, 'hierarchy'], { timeout: MAESTRO_HIERARCHY_TIMEOUT_MS });
  const root = hier.extractJson(r.stdout || r.stderr);
  return { nodes: hier.flatten(root), raw: root };
}

/**
 * Hierarchy qua `uiautomator dump` (không đụng driver của Maestro đang chạy song song). Thử lại tối đa `tries` lần.
 * Trả {nodes}. Ném lỗi nếu dump không ra XML.
 */
export function getHierarchyAdb(serial, tries = 3) {
  let last = '';
  for (let i = 0; i < tries; i++) {
    const r = adb(serial, ['exec-out', 'uiautomator', 'dump', '/dev/tty']);
    const text = r.stdout || '';
    const a = text.indexOf('<?xml');
    const b = text.lastIndexOf('</hierarchy>');
    if (a >= 0 && b > a) {
      const nodes = hier.parseUiautomatorXml(text.slice(a, b + 12));
      if (nodes.length) return { nodes };
    }
    last = (text + (r.stderr || '')).trim().slice(-300);
  }
  throw new Error(`uiautomator dump lỗi sau ${tries} lần: ${last}`);
}

/** Mật độ màn hình (dpi) hiện tại, mặc định 160 nếu không đọc được. */
export function getDensity(serial) {
  const m = /(\d+)/.exec(getDisplay(serial).density || '');
  return m ? Number(m[1]) : 160;
}

export const center = (b) => ({ x: Math.round((b.x1 + b.x2) / 2), y: Math.round((b.y1 + b.y2) / 2) });

export function tapPx(serial, x, y) {
  return adb(serial, ['shell', 'input', 'tap', String(x), String(y)]);
}

export function swipePx(serial, a, b, ms = 400) {
  return adb(serial, ['shell', 'input', 'swipe', String(a.x), String(a.y), String(b.x), String(b.y), String(ms)]);
}

/** Tìm file `<name>*.png` đệ quy trong dir (ảnh takeScreenshot của Maestro nằm rải rác theo phiên bản). */
export function findFiles(dir, re, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) findFiles(p, re, out);
    else if (re.test(e.name)) out.push(p);
  }
  return out;
}
