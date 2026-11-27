// T132: bộ chọn kịch bản chưa đo (qa:missing) — hàm thuần tools/qa/lib/missing-checks.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { measureOf, selectMissing, parseArgs } from '../../../tools/qa/lib/missing-checks.mjs';

const chk = (id, pass, extra = {}) => ({ id, pass, violations: [], info: {}, ...extra });
const catalog = [
  { id: 'a', rubric: ['R4', 'R5'] },
  { id: 'b', rubric: ['R4', 'R5'] },
  { id: 'c', rubric: ['R1'] },
  { id: 'd', rubric: ['R4'] },
  { id: 'e', rubric: ['R5'] },
  { id: 'f', rubric: ['R4', 'R5'] },
];

test('measureOf: pass true/false = đã đo; null = chưa; app-not-foreground = chưa', () => {
  assert.equal(measureOf(null, 'R4').note, 'no-result');
  assert.equal(measureOf({ checks: [chk('R4', true)] }, 'R4').measured, true);
  assert.equal(measureOf({ checks: [chk('R4', false, { violations: [{ reason: 'ngoài allowlist' }] })] }, 'R4').measured, true);
  const nul = measureOf({ checks: [chk('R4', null, { info: { status: 'no-hierarchy-or-allowlist' } })] }, 'R4');
  assert.equal(nul.measured, false);
  assert.match(nul.note, /no-hierarchy/);
  const nf = measureOf({ checks: [chk('R4', false, { violations: [{ reason: 'app-not-foreground' }] })] }, 'R4');
  assert.deepEqual([nf.measured, nf.note], [false, 'app-not-foreground']);
  assert.equal(measureOf({ checks: [] }, 'R4').note, 'no-check-in-result');
});

test('measureOf: đo ở snapshot giữa lúc chơi cũng tính khi lượt cuối không đo', () => {
  const r = { checks: [chk('R4', null)], snapshots: [{ checks: [chk('R4', true)] }] };
  assert.deepEqual(measureOf(r, 'R4'), { measured: true, source: 'snapshot', note: '' });
});

test('selectMissing: chỉ xét kịch bản có R trong rubric; gồm cả chưa từng chạy; đếm theo R', () => {
  const results = [
    { id: 'a', checks: [chk('R4', true), chk('R5', true)] },
    { id: 'b', checks: [chk('R4', true), chk('R5', null, { info: { status: 'no-hierarchy' } })] },
    { id: 'c', checks: [] },
    { id: 'e', checks: [chk('R5', false)] },
    // d, f: chưa chạy
  ];
  const sel = selectMissing(catalog, results, ['R4', 'R5']);
  assert.deepEqual(sel.missing.map((m) => m.id), ['b', 'd', 'f']);
  assert.deepEqual(sel.missing[0].rs, ['R5']);
  assert.deepEqual(sel.missing[1].reasons, { R4: 'no-result' });
  assert.equal(sel.total, 3);
  assert.deepEqual(sel.byR, { R4: { applicable: 4, missing: 2 }, R5: { applicable: 4, missing: 2 } });
});

test('selectMissing: --build-current coi lượt bản cũ là chưa đo (stale-build)', () => {
  const results = [{ id: 'a', checks: [chk('R4', true)], old: true }, { id: 'd', checks: [chk('R4', true)] }];
  const sel = selectMissing(catalog, results, ['R4'], (r) => !r.old);
  assert.deepEqual(sel.missing.map((m) => [m.id, m.reasons.R4]), [['a', 'stale-build'], ['b', 'no-result'], ['f', 'no-result']]);
});

test('parseArgs', () => {
  assert.deepEqual(parseArgs(['R4', 'R5', '--json', '--build-current']), { rs: ['R4', 'R5'], json: true, buildCurrent: true, qaOut: undefined, errors: [] });
  assert.equal(parseArgs(['--qa-out', 'x', 'R4']).qaOut, 'x');
  assert.ok(parseArgs([]).errors.length);
  assert.ok(parseArgs(['R4', '--bad']).errors.length);
});
