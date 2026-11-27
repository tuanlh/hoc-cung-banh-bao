// Dấu vân tay mã nguồn đi vào APK e2e: không đổi thì lượt QA sau dùng lại APK, bỏ qua build.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const INPUTS = ['src', 'content', 'assets', 'modules', 'plugins', 'app.config.ts', 'package.json', 'package-lock.json', 'index.ts', 'tsconfig.json'];
/** File chữ băm theo nội dung (content:build ghi lại file giống hệt không làm đổi dấu); file nhị phân lớn băm theo cỡ + giờ sửa. */
const TEXT = /\.(tsx?|jsx?|json|mjs|cjs|xml|kt|java|gradle)$/i;

export function sourceHash(root) {
  const h = crypto.createHash('sha1');
  const walk = (p) => {
    let st;
    try { st = fs.statSync(p); } catch { return; }
    if (st.isDirectory()) {
      for (const n of fs.readdirSync(p).sort()) if (n !== 'node_modules' && n !== 'build') walk(path.join(p, n));
      return;
    }
    const rel = path.relative(root, p).replace(/\\/g, '/');
    // e2e đóng gói teacher-call stub: video thật không ảnh hưởng APK.
    if (/^assets\/video\/teacher-call\/[^/]+\.mp4$/.test(rel)) return;
    h.update(`${rel}\0`);
    if (TEXT.test(p)) h.update(fs.readFileSync(p));
    else h.update(`${st.size}:${Math.round(st.mtimeMs)}`);
  };
  for (const i of INPUTS) walk(path.join(root, i));
  return h.digest('hex');
}
