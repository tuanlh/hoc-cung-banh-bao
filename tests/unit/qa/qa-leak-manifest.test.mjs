import test from 'node:test';
import assert from 'node:assert/strict';
import { checkReleaseManifest, parseManifest } from '../../../tools/qa/lib/manifest-check.mjs';

const GOOD_PERMS = ['CAMERA', 'VIBRATE', 'WAKE_LOCK', 'ACCESS_NETWORK_STATE', 'MODIFY_AUDIO_SETTINGS'];
function manifest({ perms = GOOD_PERMS, features = { 'android.hardware.camera': 'false', 'android.hardware.camera.autofocus': 'false' }, extra = '' } = {}) {
  const p = perms.map((n) => `<uses-permission android:name="${n.includes('.') ? n : 'android.permission.' + n}" />`).join('\n');
  const f = Object.entries(features)
    .map(([n, r]) => `<uses-feature android:name="${n}"${r === undefined ? '' : ` android:required="${r}"`} />`)
    .join('\n');
  return `<manifest xmlns:android="x" package="com.banhbao.hoccung">\n${p}\n${f}\n${extra}\n<application/></manifest>`;
}

test('manifest tốt: ok', () => {
  const r = checkReleaseManifest(manifest({ extra: '<uses-permission android:name="com.banhbao.hoccung.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION" />' }));
  assert.deepEqual(r, { ok: true, problems: [] });
});

test('thiếu CAMERA', () => {
  const r = checkReleaseManifest(manifest({ perms: ['VIBRATE'] }));
  assert.match(r.problems.join('|'), /Thiếu uses-permission CAMERA/);
});

test('có RECORD_AUDIO hoặc INTERNET là lỗi', () => {
  assert.match(checkReleaseManifest(manifest({ perms: [...GOOD_PERMS, 'RECORD_AUDIO'] })).problems.join('|'), /RECORD_AUDIO/);
  assert.match(checkReleaseManifest(manifest({ perms: [...GOOD_PERMS, 'INTERNET'] })).problems.join('|'), /INTERNET/);
});

test('phần tử tools:node="remove" không tính là có quyền', () => {
  const x = manifest({ extra: '<uses-permission android:name="android.permission.RECORD_AUDIO" tools:node="remove" />' });
  assert.equal(checkReleaseManifest(x).ok, true);
  assert.ok(!parseManifest(x).permissions.includes('android.permission.RECORD_AUDIO'));
});

test('uses-feature thiếu / required=true / không đặt là lỗi', () => {
  assert.match(checkReleaseManifest(manifest({ features: {} })).problems.join('|'), /Thiếu uses-feature android.hardware.camera /);
  const t = checkReleaseManifest(manifest({ features: { 'android.hardware.camera': 'true', 'android.hardware.camera.autofocus': 'false' } }));
  assert.match(t.problems.join('|'), /camera phải có android:required="false"/);
  const u = checkReleaseManifest(manifest({ features: { 'android.hardware.camera': 'false', 'android.hardware.camera.autofocus': undefined } }));
  assert.match(u.problems.join('|'), /autofocus phải có/);
});

test('quyền lạ được liệt kê; quyền của chính package được phép; comment bị bỏ qua', () => {
  const r = checkReleaseManifest(manifest({ perms: [...GOOD_PERMS, 'READ_CONTACTS'], extra: '<!-- <uses-permission android:name="android.permission.SEND_SMS" /> -->' }));
  assert.equal(r.problems.length, 1);
  assert.match(r.problems[0], /Quyền lạ.*READ_CONTACTS/);
});
