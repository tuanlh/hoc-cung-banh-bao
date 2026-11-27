// Gỡ quyền INTERNET (và overlay) ở bản release (APP_VARIANT=release). Bản dev cần mạng cho Metro.
// Phải dùng tools:node="remove" vì các thư viện khác thêm quyền này khi gộp manifest.
const { withAndroidManifest } = require('expo/config-plugins');

const REMOVED = ['android.permission.INTERNET', 'android.permission.SYSTEM_ALERT_WINDOW'];

function removeInternet(manifest) {
  const root = manifest.manifest;
  root.$ = { ...root.$, 'xmlns:tools': 'http://schemas.android.com/tools' };
  const perms = (root['uses-permission'] || []).filter((p) => !REMOVED.includes(p.$['android:name']));
  for (const name of REMOVED) {
    perms.push({ $: { 'android:name': name, 'tools:node': 'remove' } });
  }
  root['uses-permission'] = perms;
  return manifest;
}

module.exports = function withNoInternet(config) {
  if (process.env.APP_VARIANT !== 'release') return config;
  return withAndroidManifest(config, (c) => {
    c.modResults = removeInternet(c.modResults);
    return c;
  });
};
module.exports.removeInternet = removeInternet;
