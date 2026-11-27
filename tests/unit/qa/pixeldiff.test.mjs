// Test logic so pixel (node:test; npm run qa:unit).
import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, comparePng } from '../../../tools/qa/lib/pixeldiff.mjs';

const img = (w, h, v) => ({ width: w, height: h, data: Buffer.alloc(w * h * 4, v) });

test('classify pass/warn/fail', () => {
  assert.equal(classify(0.005), 'pass');
  assert.equal(classify(0.01), 'warn');
  assert.equal(classify(0.2), 'fail');
});
test('ảnh giống nhau -> pass 0%', async () => {
  const r = await comparePng(img(4, 4, 255), img(4, 4, 255));
  assert.equal(r.status, 'pass');
  assert.equal(r.diffPixels, 0);
});
test('khác kích thước -> fail', async () => {
  const r = await comparePng(img(4, 4, 0), img(5, 4, 0));
  assert.equal(r.status, 'fail');
  assert.ok(r.sizeMismatch);
});
test('ảnh khác hoàn toàn -> fail', async () => {
  const r = await comparePng(img(4, 4, 0), img(4, 4, 255));
  assert.equal(r.status, 'fail');
});
