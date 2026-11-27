const { removeInternet } = require('../../plugins/withNoInternet');

type Perm = { $: Record<string, string> };

describe('withNoInternet', () => {
  const manifest = () => ({
    manifest: {
      $: {},
      'uses-permission': [
        { $: { 'android:name': 'android.permission.INTERNET' } },
        { $: { 'android:name': 'android.permission.VIBRATE' } },
      ] as Perm[],
    },
  });

  it('giữ quyền khác và đánh dấu tools:node=remove cho INTERNET để không bị thư viện thêm lại', () => {
    const out = removeInternet(manifest());
    const perms: Perm[] = out.manifest['uses-permission'];
    expect(perms.find((p) => p.$['android:name'] === 'android.permission.VIBRATE')).toBeTruthy();
    const internet = perms.filter((p) => p.$['android:name'] === 'android.permission.INTERNET');
    expect(internet).toHaveLength(1);
    expect(internet[0].$['tools:node']).toBe('remove');
    expect(out.manifest.$['xmlns:tools']).toBeTruthy();
  });

  it('cũng gỡ quyền overlay', () => {
    const out = removeInternet(manifest());
    const o = out.manifest['uses-permission'].find((p: Perm) => p.$['android:name'] === 'android.permission.SYSTEM_ALERT_WINDOW');
    expect(o.$['tools:node']).toBe('remove');
  });
});
