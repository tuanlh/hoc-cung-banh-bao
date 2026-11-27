// prepareDevice: tắt hộp thoại "Viewing full screen / Got it"; lỗi adb không làm vỡ luồng. npm run qa:unit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareDevice, prepareDeviceArgs } from '../../../tools/qa/env.mjs';

test('prepareDeviceArgs: lệnh adb đúng', () => {
  assert.deepEqual(prepareDeviceArgs('emulator-5554'), ['-s', 'emulator-5554', 'shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed']);
});

test('prepareDevice: gọi adb với args đúng, trả true khi code 0', () => {
  const calls = [];
  const ok = prepareDevice('S1', (cmd, args, opts) => { calls.push([cmd, args, opts]); return { code: 0, stdout: '', stderr: '' }; });
  assert.equal(ok, true);
  assert.equal(calls[0][0], 'adb');
  assert.deepEqual(calls[0][1], prepareDeviceArgs('S1'));
});

test('prepareDevice: adb lỗi/timeout/throw không throw', () => {
  assert.equal(prepareDevice('S1', () => ({ code: 1, stdout: '', stderr: 'x' })), false);
  assert.equal(prepareDevice('S1', () => ({ code: -1, timedOut: true, stdout: '', stderr: '' })), false);
  assert.equal(prepareDevice('S1', () => { throw new Error('adb không có'); }), false);
});
