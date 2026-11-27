// Test tri-state R2/R3/R5/R7 (node:test; chạy: npm run qa:unit). Jest không nhận .mjs nên không lẫn với `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkR2, checkR3 } from '../../../tools/qa/checks/touch.mjs';
import { checkR5 } from '../../../tools/qa/checks/text.mjs';
import { applyExpect, NO_TARGET_MSG } from '../../../tools/qa/checks/expect.mjs';
import { expectTargets, validateExpect } from '../../../tools/qa/lib/catalog.mjs';

const n = (id, x) => ({ id, text: '', bounds: { x1: x, y1: 0, x2: x + 400, y2: 400 } });

test('0 mục tiêu -> na (pass:true), >0 -> pass', () => {
  const r2 = checkR2([]);
  assert.equal(r2.status, 'na');
  assert.equal(r2.pass, true);
  assert.equal(checkR3([], 320).status, 'na');
  assert.equal(checkR5([]).status, 'na');
  const ok = checkR2([n('target-a', 0), n('target-b', 600)]);
  assert.equal(ok.status, 'pass');
  assert.equal(ok.info.measured, 2);
});

test('có vi phạm -> fail', () => {
  const nodes = ['a', 'b', 'c', 'd', 'e'].map((k, i) => n(`target-${k}`, i * 500));
  assert.equal(checkR2(nodes).status, 'fail');
});

test('applyExpect: some + mọi phép đo 0 -> FAIL', () => {
  const final = [checkR2([])];
  const mid = [checkR2([])];
  const failed = applyExpect({ R2: 'some' }, [final, mid]);
  assert.deepEqual(failed, ['R2']);
  assert.equal(final[0].pass, false);
  assert.equal(final[0].status, 'fail');
  assert.equal(final[0].violations[0].reason, NO_TARGET_MSG);
});

test('applyExpect: some + mid có mục tiêu -> giữ na/pass; none -> na', () => {
  const final = [checkR2([])];
  const mid = [checkR2([n('target-a', 0)])];
  assert.deepEqual(applyExpect({ R2: 'some' }, [final, mid]), []);
  assert.equal(final[0].status, 'na');
  const f2 = [checkR2([])];
  assert.deepEqual(applyExpect({ R2: 'none' }, [f2]), []);
  assert.equal(f2[0].status, 'na');
});

test('expectTargets: mặc định theo màn + ghi đè', () => {
  assert.deepEqual(expectTargets({ params: { screen: 'game' } }), { R2: 'some', R3: 'some', R5: 'some', R7: 'some' });
  assert.equal(expectTargets({ params: { screen: 'lobby' } }).R2, 'some');
  assert.equal(expectTargets({ params: { screen: 'celebration' } }).R7, 'none');
  assert.equal(expectTargets({ params: { screen: 'rest' } }).R2, 'none');
  assert.equal(expectTargets({ params: { lesson: 'x' } }).R2, 'some');
  assert.equal(expectTargets({ params: { screen: 'gallery' }, expect: { targets: 'some' } }).R3, 'some');
  const o = expectTargets({ params: { screen: 'game' }, expect: { R7: 'none' } });
  assert.equal(o.R7, 'none');
  assert.equal(o.R2, 'some');
  assert.equal(expectTargets({ params: {} }), null);
});

test('validateExpect: từ chối expect sai / thiếu khai báo', () => {
  assert.ok(validateExpect({ params: { screen: 'game' }, rubric: ['R2'], expect: { targets: 'many' } }).length);
  assert.ok(validateExpect({ params: { screen: 'game' }, rubric: ['R2'], expect: { R9: 'some' } }).length);
  assert.ok(validateExpect({ params: { screen: 'game' }, rubric: ['R2'], expect: [] }).length);
  assert.ok(validateExpect({ params: {}, rubric: ['R2'] }).length);
  assert.deepEqual(validateExpect({ params: {}, rubric: ['R14'] }), []);
  assert.deepEqual(validateExpect({ params: {}, rubric: ['R2'], expect: { targets: 'none' } }), []);
  assert.deepEqual(validateExpect({ params: { screen: 'game' }, rubric: ['R2'] }), []);
});
