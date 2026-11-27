/* eslint-disable @typescript-eslint/no-require-imports */
const { RuleTester } = require('eslint');
const plugin = require('../../../tools/eslint-rules');

const tester = new RuleTester({
  parser: require.resolve('@typescript-eslint/parser'),
  parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } },
});

tester.run('no-camera-capture-api', plugin.rules['no-camera-capture-api'], {
  valid: [
    { code: '<CameraView facing="front" mirror style={s} />', filename: 'src/features/teacher-call/CameraPip.tsx' },
    { code: 'const [perm, ask] = useCameraPermissions();', filename: 'src/features/teacher-call/hooks/useCameraGate.ts' },
    { code: 'ref.current?.getAvailablePictureSizesAsync()', filename: 'src/features/teacher-call/x.ts' },
    { code: 'const takePicture = 1; foo(takePicture);', filename: 'src/x.ts' },
  ],
  invalid: [
    { code: 'ref.current.takePictureAsync({ quality: 0.5 })', filename: 'src/features/teacher-call/CameraPip.tsx', errors: [{ messageId: 'call' }] },
    { code: 'await cam.recordAsync()', filename: 'src/features/teacher-call/CameraPip.tsx', errors: [{ messageId: 'call' }] },
    { code: 'cam?.stopRecording()', filename: 'src/x.ts', errors: [{ messageId: 'call' }] },
    { code: "cam['takePictureAsync']()", filename: 'src/x.ts', errors: [{ messageId: 'call' }] },
    { code: 'const api = { recordAsync() {} };', filename: 'src/x.ts', errors: [{ messageId: 'call' }] },
    { code: "import { takePictureAsync } from 'x';", filename: 'src/x.ts', errors: [{ messageId: 'call' }] },
    { code: '<CameraView onCameraReady={() => grab()} />', filename: 'src/features/teacher-call/CameraPip.tsx', errors: [{ messageId: 'prop' }] },
    { code: '<CameraView onBarcodeScanned={f} />', filename: 'src/x.tsx', errors: [{ messageId: 'prop' }] },
  ],
});

describe('no-camera-capture-api', () => {
  it('RuleTester chạy', () => { expect(true).toBe(true); });
  it('được bật cho src/ trong .eslintrc.js', () => {
    const cfg = require('../../../.eslintrc.js');
    const o = cfg.overrides.find((x: { rules?: Record<string, string> }) => x.rules?.['banhbao/no-camera-capture-api']);
    expect(o.rules['banhbao/no-camera-capture-api']).toBe('error');
    expect(o.files).toEqual(expect.arrayContaining(['src/**/*.ts', 'src/**/*.tsx']));
  });
});
