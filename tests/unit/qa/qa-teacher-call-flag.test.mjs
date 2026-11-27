import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTeacherCallFlag } from '../../../tools/qa/lib/teacher-call-flag.mjs';

test('dev/e2e: mặc định stub, TEACHER_CALL_ASSETS=full được giữ', () => {
  for (const f of ['dev', 'e2e']) {
    assert.deepEqual(resolveTeacherCallFlag(f, undefined), { mode: 'stub' });
    assert.deepEqual(resolveTeacherCallFlag(f, ''), { mode: 'stub' });
    assert.deepEqual(resolveTeacherCallFlag(f, 'stub'), { mode: 'stub' });
    assert.deepEqual(resolveTeacherCallFlag(f, 'full'), { mode: 'full' });
  }
});

test('release: ép full khi không đặt, FAIL khi đặt stub (FR-019)', () => {
  assert.deepEqual(resolveTeacherCallFlag('release', undefined), { mode: 'full' });
  assert.deepEqual(resolveTeacherCallFlag('release', 'full'), { mode: 'full' });
  const r = resolveTeacherCallFlag('release', 'stub');
  assert.match(r.error, /từ chối/);
});

test('giá trị lạ là lỗi ở mọi flavor', () => {
  for (const f of ['dev', 'e2e', 'release']) assert.match(resolveTeacherCallFlag(f, 'both').error, /không hợp lệ/);
});
