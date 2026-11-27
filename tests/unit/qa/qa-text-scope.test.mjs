// T132: R4/R5 đo được trên mọi màn — chuỗi ghép 'A a', loại node ngoài app (launcher/systemui), app-not-foreground.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import hier from '../../../tools/qa/lib/hierarchy.cjs';
import textLib from '../../../tools/qa/lib/text.cjs';
import { checkR4, checkR5 } from '../../../tools/qa/checks/text.mjs';
import { runChecks } from '../../../tools/qa/checks/index.mjs';

const APP = 'com.banhbao.hoccung';
const allow = textLib.buildAllowlist(['cat', 'Hello!']);
const n = (id, text = '', extra = {}) => ({ id, text, desc: '', package: '', ...extra });

test("R4: chữ cái ghép 'A a' (ContentLabel item.letter) hợp lệ; 'A b' và chữ có dấu vẫn FAIL", () => {
  const ok = textLib.findDisallowedText([n('label-letter-a-text', 'A a'), n('label-letter-z-text', 'Z z'), n('x', 'q q')], allow);
  assert.deepEqual(ok, []);
  const bad = textLib.findDisallowedText([n('b', 'A b'), n('c', 'Ă ă'), n('d', 'AA aa'), n('e', 'a  a')], allow);
  assert.deepEqual(bad.map((b) => b.id), ['b', 'c', 'd', 'e']);
  assert.equal(bad[1].reason, 'chữ tiếng Việt');
});

test('flatten: suy package từ tiền tố resource-id và kế thừa xuống cây con; android:/testID không gán gói', () => {
  assert.equal(hier.packageFromId('com.android.systemui:id/clock'), 'com.android.systemui');
  assert.equal(hier.packageFromId('android:id/content'), '');
  assert.equal(hier.packageFromId('screen-lobby'), '');
  const tree = {
    attributes: {},
    children: [
      { attributes: { 'resource-id': 'com.google.android.apps.nexuslauncher:id/workspace' }, children: [{ attributes: { text: 'Học cùng Bánh Bao' } }] },
      { attributes: {}, children: [{ attributes: { 'resource-id': 'screen-lobby' }, children: [{ attributes: { text: 'cat' } }] }] },
    ],
  };
  const flat = hier.flatten(tree);
  const byText = Object.fromEntries(flat.filter((x) => x.text).map((x) => [x.text, x.package]));
  assert.equal(byText['Học cùng Bánh Bao'], 'com.google.android.apps.nexuslauncher');
  assert.equal(byText.cat, '');
});

test('parseUiautomatorXml giữ thuộc tính package', () => {
  const xml = '<hierarchy><node index="0" text="" resource-id="" package="com.android.launcher" bounds="[0,0][10,10]"><node text="Hi" resource-id="screen-x" package="com.banhbao.hoccung" bounds="[0,0][5,5]"/></node></hierarchy>';
  const nodes = hier.parseUiautomatorXml(xml);
  assert.deepEqual(nodes.map((x) => x.package), ['com.android.launcher', APP]);
});

test('scopeToApp: bỏ node gói khác, app ở foreground khi còn bằng chứng của app', () => {
  const nodes = [n('com.android.systemui:id/clock', '6:05', { package: 'com.android.systemui' }), n('screen-lobby'), n('label-cat', 'cat')];
  const s = textLib.scopeToApp(nodes, APP);
  assert.equal(s.foreground, true);
  assert.equal(s.dropped, 1);
  assert.deepEqual(s.nodes.map((x) => x.id), ['screen-lobby', 'label-cat']);
  assert.equal(textLib.scopeToApp([n('screen-x')], APP).dropped, 0); // không node ngoại -> giữ nguyên
});

test('R4/R5: dump lúc launcher -> app-not-foreground (không PASS vô nghĩa, không báo oan chữ tên app)', () => {
  const launcher = [
    n('', '', { package: '' }),
    n('com.google.android.apps.nexuslauncher:id/workspace', '', { package: 'com.google.android.apps.nexuslauncher' }),
    n('', 'Học cùng Bánh Bao', { package: 'com.google.android.apps.nexuslauncher' }),
    n('android:id/content', '', { package: '' }),
  ];
  const r4 = checkR4(launcher, allow, APP);
  assert.equal(r4.pass, false);
  assert.deepEqual(r4.violations.map((v) => v.reason), ['app-not-foreground']);
  assert.equal(r4.info.foreground, false);
  const r5 = checkR5(launcher, 4, APP);
  assert.equal(r5.pass, false);
  assert.equal(r5.status, 'fail');
  assert.equal(r5.violations[0].reason, 'app-not-foreground');
});

test('R4/R5: status bar + nội dung app -> chỉ đo node app', () => {
  const nodes = [
    n('com.android.systemui:id/clock', 'Thu, Nov 19 ă', { package: 'com.android.systemui' }),
    n('screen-game'),
    n('label-cat', 'cat'),
    n('label-cat-text', 'cat'),
    n('label-dog', 'dog'),
  ];
  const r4 = checkR4(nodes, allow, APP);
  assert.deepEqual(r4.violations.map((v) => v.id), ['label-dog']); // 'dog' ngoài allowlist; chữ systemui bị bỏ
  assert.equal(r4.info.droppedForeign, 1);
  const r5 = checkR5(nodes, 4, APP);
  assert.equal(r5.pass, true);
  assert.equal(r5.info.count, 2);
});

test('runChecks: R4/R5 dùng APP_ID mặc định', () => {
  const nodes = [n('com.android.systemui:id/clock', '6:05', { package: 'com.android.systemui' })];
  const out = runChecks({ rubric: ['R4', 'R5'], nodes, allow });
  assert.deepEqual(out.map((c) => [c.id, c.pass]), [['R4', false], ['R5', false]]);
});

test('mẫu thật: dump launcher (jigsaw-correct t130) -> app-not-foreground', (t) => {
  const f = path.resolve(import.meta.dirname, '../../../.qa-out/t130-rest-emulator-5558/runs/jigsaw-correct.run1/2026-11-19_180520/.run-emulator-5558-jigsaw-correct/screen-hierarchy/step-007-launchApp-com.banhbao.hoccung.json');
  if (!fs.existsSync(f)) return t.skip('không có mẫu .qa-out');
  const nodes = hier.flatten(hier.extractJson(fs.readFileSync(f, 'utf8')));
  assert.ok(nodes.some((x) => x.package === 'com.google.android.apps.nexuslauncher'));
  const r4 = checkR4(nodes, allow, APP);
  assert.deepEqual(r4.violations.map((v) => v.reason), ['app-not-foreground']);
});
