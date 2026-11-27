// Test idInText của coverage (node:test; npm run qa:unit).
import test from 'node:test';
import assert from 'node:assert/strict';
import { idInText } from '../../../tools/qa/lib/ids.mjs';

test('literal và động', () => {
  assert.ok(idInText('testID="trace-board"', 'trace-board'));
  assert.ok(idInText('testID={`piece-${i}`}', 'piece-0'));
  assert.ok(!idInText('testID="jigsaw"', 'target-wrong-1'));
});
test('qaTargetIds sinh target-correct/target-wrong-N', () => {
  const s = 'const ids = qaTargetIds(flags)';
  assert.ok(idInText(s, 'target-wrong-2'));
  assert.ok(idInText(s, 'target-correct'));
});
test('game chỉ có target-correct không có target-wrong', () => {
  assert.ok(!idInText("<QaTarget id=\"target-correct\" />", 'target-wrong-1'));
});
