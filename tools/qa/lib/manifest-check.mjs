// T260: kiểm manifest release (hàm thuần, không đọc file). Dùng bởi tools/qa/leak-check.mjs.
// Quy tắc: chỉ thêm CAMERA (không RECORD_AUDIO, không INTERNET); uses-feature camera + autofocus required="false";
// không có quyền lạ ngoài danh sách cho phép.

export const ALLOWED_PERMISSIONS = [
  'android.permission.CAMERA',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.VIBRATE',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.WAKE_LOCK',
];
export const REQUIRED_FEATURES = ['android.hardware.camera', 'android.hardware.camera.autofocus'];
const FORBIDDEN_PERMISSIONS = ['android.permission.RECORD_AUDIO', 'android.permission.INTERNET'];

function attrs(tagText) {
  const out = {};
  for (const m of tagText.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) out[m[1]] = m[2];
  return out;
}

function collect(xml, tag) {
  const clean = xml.replace(/<!--[\s\S]*?-->/g, '');
  return [...clean.matchAll(new RegExp(`<${tag}\\b[^>]*>`, 'g'))].map((m) => attrs(m[0]));
}

/** Trả về { permissions, features } (bỏ phần tử tools:node="remove"). */
export function parseManifest(xml) {
  const permissions = collect(xml, 'uses-permission')
    .filter((a) => a['tools:node'] !== 'remove')
    .map((a) => a['android:name']);
  const features = collect(xml, 'uses-feature')
    .filter((a) => a['tools:node'] !== 'remove')
    .map((a) => ({ name: a['android:name'], required: a['android:required'] }));
  return { permissions, features };
}

/** @returns {{ ok: boolean, problems: string[] }} */
export function checkReleaseManifest(xml, { packageName = 'com.banhbao.hoccung' } = {}) {
  const { permissions, features } = parseManifest(xml);
  const problems = [];
  if (!permissions.includes('android.permission.CAMERA')) problems.push('Thiếu uses-permission CAMERA');
  for (const p of FORBIDDEN_PERMISSIONS) {
    if (permissions.includes(p)) problems.push(`Manifest release có quyền cấm ${p.split('.').pop()}`);
  }
  for (const f of REQUIRED_FEATURES) {
    const found = features.find((x) => x.name === f);
    if (!found) problems.push(`Thiếu uses-feature ${f} (cần required="false")`);
    else if (found.required !== 'false') problems.push(`uses-feature ${f} phải có android:required="false" (hiện: ${found.required ?? 'không đặt'})`);
  }
  const own = (p) => p.startsWith(`${packageName}.`);
  const unknown = permissions.filter((p) => !ALLOWED_PERMISSIONS.includes(p) && !own(p) && !FORBIDDEN_PERMISSIONS.includes(p));
  for (const p of unknown) problems.push(`Quyền lạ ngoài danh sách cho phép: ${p}`);
  return { ok: problems.length === 0, problems };
}
