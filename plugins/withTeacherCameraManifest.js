// Cuộc gọi cô giáo (spec 002): camera trước chỉ để hiện hình bé trong PiP, không chụp/quay/ghi âm.
// - uses-feature camera + camera.autofocus với required=false (thiết bị không có camera vẫn cài được app).
// - Bảo đảm KHÔNG có RECORD_AUDIO (tools:node="remove" vì thư viện khác có thể thêm khi gộp manifest).
// Độc lập với plugins/withNoInternet.js (không đụng INTERNET/SYSTEM_ALERT_WINDOW).
const { withAndroidManifest } = require('expo/config-plugins');

const FEATURES = ['android.hardware.camera', 'android.hardware.camera.autofocus'];
const REMOVED = ['android.permission.RECORD_AUDIO'];

function applyCameraManifest(manifest) {
  const root = manifest.manifest;
  root.$ = { ...root.$, 'xmlns:tools': 'http://schemas.android.com/tools' };

  const features = (root['uses-feature'] || []).filter((f) => !FEATURES.includes(f.$['android:name']));
  for (const name of FEATURES) features.push({ $: { 'android:name': name, 'android:required': 'false' } });
  root['uses-feature'] = features;

  const perms = (root['uses-permission'] || []).filter((p) => !REMOVED.includes(p.$['android:name']));
  for (const name of REMOVED) perms.push({ $: { 'android:name': name, 'tools:node': 'remove' } });
  root['uses-permission'] = perms;
  return manifest;
}

module.exports = function withTeacherCameraManifest(config) {
  return withAndroidManifest(config, (c) => {
    c.modResults = applyCameraManifest(c.modResults);
    return c;
  });
};
module.exports.applyCameraManifest = applyCameraManifest;
