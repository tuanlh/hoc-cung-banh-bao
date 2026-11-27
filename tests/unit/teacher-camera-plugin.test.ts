const { applyCameraManifest } = require('../../plugins/withTeacherCameraManifest');

type Entry = { $: Record<string, string> };

describe('withTeacherCameraManifest', () => {
  const manifest = () => ({
    manifest: {
      $: {},
      'uses-feature': [{ $: { 'android:name': 'android.hardware.camera', 'android:required': 'true' } }] as Entry[],
      'uses-permission': [
        { $: { 'android:name': 'android.permission.CAMERA' } },
        { $: { 'android:name': 'android.permission.RECORD_AUDIO' } },
        { $: { 'android:name': 'android.permission.VIBRATE' } },
      ] as Entry[],
    },
  });

  it('camera và autofocus đều required=false, không trùng lặp', () => {
    const out = applyCameraManifest(manifest()).manifest['uses-feature'] as Entry[];
    for (const n of ['android.hardware.camera', 'android.hardware.camera.autofocus']) {
      const f = out.filter((e) => e.$['android:name'] === n);
      expect(f).toHaveLength(1);
      expect(f[0].$['android:required']).toBe('false');
    }
  });

  it('RECORD_AUDIO bị gỡ bằng tools:node=remove, quyền khác được giữ', () => {
    const out = applyCameraManifest(manifest());
    const perms = out.manifest['uses-permission'] as Entry[];
    const rec = perms.filter((p) => p.$['android:name'] === 'android.permission.RECORD_AUDIO');
    expect(rec).toHaveLength(1);
    expect(rec[0].$['tools:node']).toBe('remove');
    expect(perms.find((p) => p.$['android:name'] === 'android.permission.CAMERA')).toBeTruthy();
    expect(perms.find((p) => p.$['android:name'] === 'android.permission.VIBRATE')).toBeTruthy();
    expect(out.manifest.$['xmlns:tools']).toBeTruthy();
  });

  it('không đụng INTERNET (việc của withNoInternet)', () => {
    const m = manifest();
    m.manifest['uses-permission'].push({ $: { 'android:name': 'android.permission.INTERNET' } });
    const perms = applyCameraManifest(m).manifest['uses-permission'] as Entry[];
    const net = perms.find((p) => p.$['android:name'] === 'android.permission.INTERNET')!;
    expect(net.$['tools:node']).toBeUndefined();
  });
});
