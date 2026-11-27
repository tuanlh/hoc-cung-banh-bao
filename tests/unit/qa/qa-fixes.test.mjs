// Test sửa checker sau QA1 (node:test; npm run qa:unit): R2 bỏ target-zone-*, R12 lessonEnd, R4 khoá `en`, expect.lessonEnd.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { checkR2 } from '../../../tools/qa/checks/touch.mjs';
import { runChecks } from '../../../tools/qa/checks/index.mjs';
import { expectLessonEnd, validateExpect } from '../../../tools/qa/lib/catalog.mjs';

const require = createRequire(import.meta.url);
const events = require('../../../tools/qa/lib/events.cjs');
const textLib = require('../../../tools/qa/lib/text.cjs');

const n = (id, x) => ({ id, text: '', bounds: { x1: x, y1: 0, x2: x + 400, y2: 400 } });

test('R2: target-zone-* (vùng thả) không tính', () => {
  const nodes = [n('target-correct', 0), n('target-zone-correct', 500), n('target-zone-wrong-2', 1000), n('target-zone-wrong-3', 1500), n('target-zone-wrong-4', 2000)];
  const r = checkR2(nodes);
  assert.equal(r.pass, true);
  assert.equal(r.info.measured, 1);
});

test('R2: 5 vùng chạm thật vẫn FAIL', () => {
  const nodes = [1, 2, 3, 4, 5].map((i) => n(`target-wrong-${i}`, i * 500));
  assert.equal(checkR2(nodes).pass, false);
});

test('R12: expectLessonEnd=false bỏ đòi lesson_end nhưng vẫn cấm sự kiện thua', () => {
  const ev = [{ e: 'feedback', t: 1 }];
  assert.equal(events.checkR12(ev).pass, false);
  assert.equal(events.checkR12(ev, { expectLessonEnd: false }).pass, true);
  const lost = [{ e: 'round_lost', t: 2 }];
  assert.equal(events.checkR12(lost, { expectLessonEnd: false }).pass, false);
});

test('runChecks truyền expectLessonEnd tới R12', () => {
  const evs = [{ e: 'feedback', t: 1 }];
  const get = (o) => runChecks({ rubric: ['R12'], events: evs, ...o })[0];
  assert.equal(get({}).pass, false);
  assert.equal(get({ expectLessonEnd: false }).pass, true);
});

test('catalog: expect.lessonEnd', () => {
  assert.equal(expectLessonEnd({}), true);
  assert.equal(expectLessonEnd({ expect: { lessonEnd: 'none' } }), false);
  const s = { rubric: ['R12'], expect: { lessonEnd: 'none' } };
  assert.deepEqual(validateExpect(s), []);
  assert.ok(validateExpect({ rubric: ['R12'], expect: { lessonEnd: 'x' } }).length > 0);
});

test('R4: chuỗi `en` trong content hợp lệ, chuỗi lạ vẫn fail, `vi` không được nạp', () => {
  const strings = textLib.collectContentStrings({ phrases: [{ en: 'Hello!', vi: 'Xin chào' }] });
  assert.ok(strings.includes('Hello!'));
  assert.ok(!strings.includes('Xin chào'));
  const allow = textLib.buildAllowlist(strings);
  const nodes = [{ id: 'label-phrase-hello-text', text: 'Hello!' }, { id: 'x', text: 'Zebrafoo' }, { id: 'y', text: 'Xin chào' }];
  const bad = textLib.findDisallowedText(nodes, allow);
  assert.deepEqual(bad.map((b) => b.id), ['x', 'y']);
});
