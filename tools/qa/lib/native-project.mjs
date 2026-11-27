// Dự án Android gốc trong C:\bb chỉ được sinh khi chạy `expo prebuild`. Chép ảnh/plugin sang C:\bb KHÔNG đổi icon launcher,
// màn splash hay AndroidManifest (từng làm APK giữ icon linh vật cũ và thiếu uses-feature camera). Module này phát hiện
// đầu vào native đổi và giữ các tinh chỉnh tay mà prebuild xoá mất.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** File quyết định tài nguyên native (đường dẫn tương đối repo). */
export const NATIVE_INPUTS = [
  'app.config.ts', 'plugins', 'assets/icon.png', 'assets/android-icon-foreground.png', 'assets/android-icon-background.png',
  'assets/android-icon-monochrome.png', 'assets/splash-icon.png',
];
export const STAMP_FILE = '.qa-native.hash';
/** Thư mục build native đường dẫn ngắn: ninja lỗi khi đường dẫn > 260 ký tự. */
export const STAGING_LINE = '    externalNativeBuild { cmake { buildStagingDirectory file("C:/x") } }';
export const JVM_ARGS = 'org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1536m';

export function nativeHash(repo) {
  const h = crypto.createHash('sha1');
  const walk = (p) => {
    let st;
    try { st = fs.statSync(p); } catch { return; }
    if (st.isDirectory()) {
      for (const n of fs.readdirSync(p).sort()) walk(path.join(p, n));
      return;
    }
    h.update(`${path.relative(repo, p).replace(/\\/g, '/')}\0`);
    h.update(fs.readFileSync(p));
  };
  for (const i of NATIVE_INPUTS) walk(path.join(repo, i));
  return h.digest('hex');
}

export function patchAppGradle(text) {
  if (text.includes('buildStagingDirectory')) return text;
  if (!/^android \{$/m.test(text)) throw new Error('app/build.gradle: không thấy khối "android {" để thêm buildStagingDirectory');
  return text.replace(/^android \{$/m, `android {\n${STAGING_LINE}`);
}

export function patchGradleProperties(text) {
  return /^org\.gradle\.jvmargs=.*$/m.test(text) ? text.replace(/^org\.gradle\.jvmargs=[^\r\n]*/m, JVM_ARGS) : `${text.trimEnd()}\n${JVM_ARGS}\n`;
}

export function applyNativeTweaks(bbRoot) {
  for (const [rel, patch] of [['android/app/build.gradle', patchAppGradle], ['android/gradle.properties', patchGradleProperties]]) {
    const file = path.join(bbRoot, rel);
    fs.writeFileSync(file, patch(fs.readFileSync(file, 'utf8')));
  }
}

export function planPrebuild(repo, bbRoot) {
  const hash = nativeHash(repo);
  if (!fs.existsSync(path.join(bbRoot, 'android', 'app', 'build.gradle'))) return { need: true, reason: 'chưa có dự án android', hash };
  let old = '';
  try { old = fs.readFileSync(path.join(bbRoot, STAMP_FILE), 'utf8').trim(); } catch { /* chưa có dấu */ }
  return old === hash ? { need: false, reason: 'đầu vào native không đổi', hash } : { need: true, reason: 'icon/splash/app.config/plugins đổi', hash };
}

export const writeNativeStamp = (bbRoot, hash) => fs.writeFileSync(path.join(bbRoot, STAMP_FILE), `${hash}\n`);
