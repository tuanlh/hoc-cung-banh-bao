/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
// Test phần thuần của tools/qa (T145): bounds->dp, contrast, allowlist, hierarchy JSON mẫu, events, gfxinfo, crash.
const hier = require('../../../tools/qa/lib/hierarchy.cjs');
const color = require('../../../tools/qa/lib/color.cjs');
const text = require('../../../tools/qa/lib/text.cjs');
const events = require('../../../tools/qa/lib/events.cjs');
const perf = require('../../../tools/qa/lib/perf.cjs');

const node = (id: string, b: string, extra: Record<string, string> = {}) => ({
  attributes: { 'resource-id': id, bounds: b, text: '', clickable: 'true', ...extra },
  children: [],
});

const SAMPLE = {
  attributes: { bounds: '[0,0][2400,1080]', 'resource-id': '' },
  children: [
    node('target-correct', '[100,200][420,520]'), // 320px = 160dp @320dpi
    node('target-wrong-1', '[500,200][660,360]'), // 160px = 80dp (<96)
    node('label-apple', '[0,0][100,60]', { text: 'apple' }),
    node('label-apple-text', '[0,0][100,60]', { text: 'apple' }),
    node('x', '[0,0][10,10]', { text: 'Quả táo' }),
    node('icon-back', '[10,10][70,70]'), // 60px = 30dp (<48)
  ],
};

describe('hierarchy', () => {
  it('parseBounds', () => {
    expect(hier.parseBounds('[1,2][30,40]')).toEqual({ x1: 1, y1: 2, x2: 30, y2: 40 });
    expect(hier.parseBounds('xx')).toBeNull();
  });
  it('pxToDp / rectDp: dp = px*160/density', () => {
    expect(hier.pxToDp(320, 320)).toBe(160);
    expect(hier.pxToDp(120, 160)).toBe(120);
    expect(hier.rectDp({ x1: 0, y1: 0, x2: 480, y2: 240 }, 480)).toEqual({ x: 0, y: 0, w: 160, h: 80 });
  });
  it('extractJson bỏ dòng log thừa; flatten đọc attributes', () => {
    const raw = `Running on emulator\n${JSON.stringify(SAMPLE)}\nDone`;
    const nodes = hier.flatten(hier.extractJson(raw));
    expect(nodes).toHaveLength(7);
    expect(nodes[1]).toMatchObject({ id: 'target-correct', clickable: true, depth: 1 });
    expect(nodes[1].bounds).toEqual({ x1: 100, y1: 200, x2: 420, y2: 520 });
    expect(() => hier.extractJson('không có json')).toThrow();
  });
  it('parseUiautomatorXml: node lồng, tự đóng, entity, thuộc tính', () => {
    const xml = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="1">
<node index="0" text="" resource-id="" content-desc="" clickable="false" enabled="true" bounds="[0,0][2400,1080]">
<node index="0" text="Quả &amp; táo" resource-id="label-apple" content-desc="" clickable="true" enabled="false" bounds="[10,20][110,80]" />
<node index="1" text="" resource-id="screen-lobby" content-desc="screen-lobby" clickable="false" bounds="[0,0][1,1]"></node>
</node></hierarchy>`;
    const nodes = hier.parseUiautomatorXml(xml);
    expect(nodes).toHaveLength(3);
    expect(nodes[0]).toMatchObject({ depth: 0, clickable: false });
    expect(nodes[1]).toMatchObject({ id: 'label-apple', text: 'Quả & táo', clickable: true, enabled: false, depth: 1 });
    expect(nodes[1].bounds).toEqual({ x1: 10, y1: 20, x2: 110, y2: 80 });
    expect(nodes[2]).toMatchObject({ id: 'screen-lobby', desc: 'screen-lobby', enabled: true, depth: 1 });
    expect(hier.parseUiautomatorXml('')).toEqual([]);
  });
  it('rectGap: dương là khe, âm là chồng lấn', () => {
    expect(hier.rectGap({ x1: 0, y1: 0, x2: 10, y2: 10 }, { x1: 30, y1: 0, x2: 40, y2: 10 })).toBe(20);
    expect(hier.rectGap({ x1: 0, y1: 0, x2: 10, y2: 10 }, { x1: 5, y1: 5, x2: 40, y2: 40 })).toBeLessThan(0);
  });
});

describe('R4-R5 trên hierarchy mẫu', () => {
  it('R4 allowlist: chữ lạ + tiếng Việt bị bắt; chữ trong allowlist qua', () => {
    const nodes = hier.flatten(SAMPLE);
    const allow = text.buildAllowlist(['apple', 'banana']);
    const bad = text.findDisallowedText(nodes, allow);
    expect(bad.map((b: any) => b.text)).toEqual(['Quả táo']);
    expect(bad[0].reason).toBe('chữ tiếng Việt');
    expect(text.findDisallowedText(hier.flatten(node('a', '[0,0][1,1]', { text: 'pear' })), allow)[0].reason).toBe('ngoài allowlist');
  });
  it('R4 bỏ qua marker screen-* và game-ready', () => {
    const allow = text.buildAllowlist([]);
    const mk = (id: string) => ({ id, text: id, desc: id });
    expect(text.findDisallowedText([mk('screen-lobby'), mk('game-ready')], allow)).toEqual([]);
  });
  it('R5 đếm label- bỏ -text/-box', () => {
    expect(text.countLabels(hier.flatten(SAMPLE))).toEqual(['label-apple']);
  });
  it('checkR5: ngưỡng 4 mặc định, 10 cho game count', () => {
    const checkR5 = (n: unknown, m?: number) => ({ pass: text.labelBudgetViolations(n, m).length === 0 });
    const nodes = hier.flatten({
      attributes: { bounds: '[0,0][10,10]', 'resource-id': '' },
      children: Array.from({ length: 6 }, (_, i) => node(`label-n${i}`, '[0,0][5,5]')),
    });
    expect(checkR5(nodes).pass).toBe(false);
    expect(checkR5(nodes, 10).pass).toBe(true);
    const many = hier.flatten({
      attributes: { bounds: '[0,0][10,10]', 'resource-id': '' },
      children: Array.from({ length: 11 }, (_, i) => node(`label-n${i}`, '[0,0][5,5]')),
    });
    expect(checkR5(many, 10).pass).toBe(false);
  });
  it('collectContentStrings lấy khoá chữ hiển thị', () => {
    expect(text.collectContentStrings({ id: 'x', label: 'cat', nested: [{ word: 'dog' }, { other: 'no' }] })).toEqual(['cat', 'dog']);
  });
});

describe('contrast (WCAG)', () => {
  it('đen/trắng = 21, cùng màu = 1', () => {
    expect(color.contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(color.contrastRatio([10, 20, 30], [10, 20, 30])).toBeCloseTo(1, 5);
  });
  it('regionContrast: nền trắng chữ đen; vùng đồng nhất -> null', () => {
    const w = 20;
    const h = 20;
    const data = new Uint8Array(w * h * 4).fill(255);
    for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) data.set([0, 0, 0, 255], (y * w + x) * 4);
    const r = color.regionContrast({ data, width: w, height: h }, { x1: 0, y1: 0, x2: w, y2: h });
    expect(r.ratio).toBeGreaterThan(15);
    const flat = new Uint8Array(w * h * 4).fill(255);
    expect(color.regionContrast({ data: flat, width: w, height: h }, { x1: 0, y1: 0, x2: w, y2: h })).toBeNull();
  });
});

describe('events R9-R12', () => {
  const L = (e: string, t: number, x = '') => `I ReactNativeJS: QA_EVT {"e":"${e}","t":${t}${x}}`;
  it('parseQaEvents', () => {
    const ev = events.parseQaEvents([L('b', 20), 'rác', L('a', 10)]);
    expect(ev.map((e: any) => e.e)).toEqual(['a', 'b']);
    // RN in nhiều đối số dạng 'QA_EVT', '{...}' -> vẫn phải parse được
    expect(events.parseQaEvents([`I ReactNativeJS: 'QA_EVT', '{"e":"x","t":5}'`])).toHaveLength(1);
  });
  it('R9 không tính highlight của gợi ý (src hint)', () => {
    const ev = events.parseQaEvents([L('voice_start', 0), L('highlight_on', 10, ',"src":"hint"'), L('highlight_on', 500, ',"src":"voice"')]);
    expect(events.checkR9(ev).pass).toBe(false);
  });
  it('R9', () => {
    expect(events.checkR9(events.parseQaEvents([L('voice_start', 0), L('highlight_on', 50), L('voice_end', 1000), L('highlight_off', 1100)])).pass).toBe(true);
    expect(events.checkR9(events.parseQaEvents([L('voice_start', 0), L('highlight_on', 300)])).pass).toBe(false);
  });
  it('R10 time=10: 500/800/2000 ±10%', () => {
    const ok = events.parseQaEvents([L('round_start', 0), L('hint_level', 500, ',"level":1'), L('hint_level', 790, ',"level":2'), L('hint_level', 2050, ',"level":3')]);
    expect(events.checkR10(ok, 10).pass).toBe(true);
    const bad = events.parseQaEvents([L('round_start', 0), L('hint_level', 900, ',"level":1')]);
    expect(events.checkR10(bad, 10).pass).toBe(false);
  });
  it('R11/R12', () => {
    expect(events.checkR11(events.parseQaEvents([L('transition_start', 0), L('transition_end', 2000)])).pass).toBe(true);
    expect(events.checkR11(events.parseQaEvents([L('transition_start', 0), L('transition_end', 1000)])).pass).toBe(false);
    expect(events.checkR11([])).toMatchObject({ pass: null, info: { status: 'pending-W3' } });
    expect(events.checkR12(events.parseQaEvents([L('lesson_end', 5)])).pass).toBe(true);
    expect(events.checkR12(events.parseQaEvents([L('round_lost', 5)])).pass).toBe(false);
  });
});

describe('perf R13/R14', () => {
  const GFX = 'Total frames rendered: 1000\nJanky frames: 30 (3.00%)\n90th percentile: 12ms\n95th percentile: 16ms\n99th percentile: 30ms';
  it('parseGfxinfo + checkR13', () => {
    const g = perf.parseGfxinfo(GFX);
    expect(g).toMatchObject({ total: 1000, janky: 30, jankyPct: 3, p90: 12 });
    expect(perf.checkR13(g).info.status).toBe('no-baseline');
    const base = { jankyPct: 3, p90: 12 };
    expect(perf.checkR13(g, base).warn).toEqual([]);
    const w = perf.checkR13({ ...g, jankyPct: 8, p90: 20 }, base);
    expect(w.pass).toBe(true); // không chặn
    expect(w.warn).toHaveLength(2);
    expect(perf.checkR13({ ...g, jankyPct: 3.5 }, base).warn).toEqual([]); // dưới 1 điểm% -> nhiễu
    expect(perf.absoluteR13(g).pass).toBe(true);
    expect(perf.absoluteR13({ ...g, jankyPct: 8 }).pass).toBe(false);
  });
  it('findCrashes', () => {
    const log = 'E AndroidRuntime: FATAL EXCEPTION: main\nE AndroidRuntime: Process: com.banhbao.hoccung, PID: 1\nE ActivityManager: ANR in com.banhbao.hoccung (x)';
    expect(perf.findCrashes(log, 'com.banhbao.hoccung').map((c: any) => c.kind)).toEqual(['FATAL', 'ANR']);
    expect(perf.findCrashes('FATAL EXCEPTION: main\nProcess: other', 'com.banhbao.hoccung')).toEqual([]);
  });
});

describe('timing / infra-error / timeout (hạ tầng QA)', () => {
  const t = require('../../../tools/qa/lib/timing.cjs');
  it('createTiming: log [t=+X.Xs] và cộng dồn bước', async () => {
    let now = 1000;
    const logs: string[] = [];
    const T = t.createTiming((m: string) => logs.push(m), () => now);
    now += 12_300;
    T.log('maestro');
    T.timeSync('pmClearMs', () => { now += 500; });
    await T.time('pmClearMs', async () => { now += 250; });
    now += 1000;
    const out = T.finish();
    expect(logs).toEqual(['[t=+12.3s] maestro']);
    expect(out.steps.pmClearMs).toBe(750);
    expect(out.totalMs).toBe(14_050);
    expect(typeof out.startedAt).toBe('string');
  });
  it('QaTimeoutError kèm lệnh và thời hạn', () => {
    const e = new t.QaTimeoutError('adb', ['-s', 'emulator-5554', 'shell', 'monkey'], 600000);
    expect(e.message).toContain('adb -s emulator-5554 shell monkey');
    expect(e.message).toContain('600000ms');
  });
  it('isInfraFailure: log rỗng / device not found / Device server died = hạ tầng; lỗi game thì không', () => {
    expect(t.isInfraFailure('', false)).toBe(true);
    expect(t.isInfraFailure('  \n', false)).toBe(true);
    expect(t.isInfraFailure('Device server died', false)).toBe(true);
    expect(t.isInfraFailure('adb: device \'emulator-5554\' not found', false)).toBe(true);
    expect(t.isInfraFailure('Assertion is false: "game-ready" is visible', false)).toBe(false);
    expect(t.isInfraFailure('', true)).toBe(false); // flow ok thì không bao giờ là lỗi hạ tầng
  });
  it('mayOverwrite: infra-error không đè kết quả thật cũ', () => {
    expect(t.mayOverwrite('pass', 'infra-error')).toBe(false);
    expect(t.mayOverwrite('fail', 'infra-error')).toBe(false);
    expect(t.mayOverwrite(undefined, 'infra-error')).toBe(true);
    expect(t.mayOverwrite('infra-error', 'infra-error')).toBe(true);
    expect(t.mayOverwrite('pass', 'fail')).toBe(true);
  });
  it('timingSection: bảng + tổng + top chậm', () => {
    const rs = [
      { id: 'a', timing: { startedAt: 'x', totalMs: 10_000, steps: { maestroMs: 8000, pmClearMs: 1000 } } },
      { id: 'b', timing: { startedAt: 'y', totalMs: 30_000, steps: { maestroMs: 29_000 } } },
      { id: 'old' },
    ];
    const text = t.timingSection(rs, 45_000).join('\n');
    expect(text).toContain('| a | x | 10.0 |');
    expect(text).toContain('Top chậm: b (30.0s), a (10.0s)');
    expect(text).toContain('2/3');
    expect(text).toContain('45.0s');
  });
});
