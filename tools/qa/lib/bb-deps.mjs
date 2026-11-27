// Đồng bộ node_modules của C:\bb với package.json/package-lock.json của repo (sync-bb chỉ chép file, không cài gói).
// Lỗi gốc: thêm expo-camera/pixelmatch vào repo mà C:\bb\node_modules không có -> "Failed to resolve plugin for module expo-camera".
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const DEPS_STAMP = '.qa-deps.hash';

const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
const readText = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };

/** Tên gói (dependencies + devDependencies + optional) của package.json. */
export function depNames(pkg) {
  return [...new Set(['dependencies', 'devDependencies', 'optionalDependencies'].flatMap((k) => Object.keys(pkg?.[k] ?? {})))];
}

/** Dấu vân tay phần khai báo gói của MỘT thư mục (package.json + package-lock.json). */
export function depsFingerprint(dir) {
  return sha1(`${readText(path.join(dir, 'package.json'))}\n--\n${readText(path.join(dir, 'package-lock.json'))}`);
}

/** Gói khai báo trong package.json của `bbDir` mà thư mục node_modules/<gói> không tồn tại. */
export function missingDeps(bbDir, exists = fs.existsSync) {
  let pkg = null;
  try { pkg = JSON.parse(readText(path.join(bbDir, 'package.json'))); } catch { /* không đọc được */ }
  return depNames(pkg).filter((n) => !exists(path.join(bbDir, 'node_modules', ...n.split('/'))));
}

/**
 * Có cần `npm install` trong bbDir không? (gọi SAU sync-bb: package.json/lock của bb đã bằng repo)
 * Cần khi: chưa có node_modules, thiếu gói khai báo, hoặc vân tay package(.json|-lock) khác dấu đã ghi lần cài thành công trước.
 * Trả {need, reason, fingerprint}.
 */
export function planDepsInstall(bbDir, { exists = fs.existsSync, readStamp = (f) => readText(f).trim() } = {}) {
  const fingerprint = depsFingerprint(bbDir);
  if (!exists(path.join(bbDir, 'node_modules'))) return { need: true, reason: 'chưa có node_modules', fingerprint };
  const miss = missingDeps(bbDir, exists);
  if (miss.length) return { need: true, reason: `thiếu gói trong node_modules: ${miss.slice(0, 8).join(', ')}${miss.length > 8 ? ` (+${miss.length - 8})` : ''}`, fingerprint };
  const stamp = readStamp(path.join(bbDir, DEPS_STAMP));
  if (stamp !== fingerprint) return { need: true, reason: stamp ? 'package.json/package-lock.json đổi so với lần cài trước' : 'chưa có dấu cài gói (lần đầu theo dõi)', fingerprint };
  return { need: false, reason: 'node_modules khớp package.json/package-lock.json', fingerprint };
}

export const writeDepsStamp = (bbDir, fingerprint) => fs.writeFileSync(path.join(bbDir, DEPS_STAMP), `${fingerprint}\n`);

/** Lệnh cài an toàn: không ghi lại package*.json, không chạy script (postinstall có thể đụng native), bỏ audit/fund cho nhanh. */
export const NPM_INSTALL_ARGS = ['install', '--no-save', '--ignore-scripts', '--no-audit', '--no-fund'];
