// Test phần thuần hàm của bot (parse args, lệnh monkey, script stress đa điểm chạm). node:test; npm run qa:unit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBotArgs, parseSeeds, buildMonkeyArgs, buildStressLines } from '../../../tools/qa/lib/bot-cmds.mjs';

test('parseBotArgs: mặc định giữ hành vi cũ', () => {
  const o = parseBotArgs([]);
  assert.equal(o.mode, 'all');
  assert.deepEqual([o.taps, o.rate, o.events, o.seed, o.pinch, o.multi], [200, 10, 3000, 1, 0, 1]);
  assert.deepEqual(o.seeds, [1]);
  assert.equal(o.out, undefined);
});

test('parseBotArgs: tuỳ chọn mới + --seed cũ vẫn dùng được', () => {
  const o = parseBotArgs(['monkey', '--seed', '7', '--pinch', '15', '--out', 'x.json', '--device', 'emulator-5556']);
  assert.equal(o.mode, 'monkey');
  assert.deepEqual(o.seeds, [7]);
  assert.equal(o.pinch, 15);
  assert.equal(o.out, 'x.json');
  assert.equal(o.device, 'emulator-5556');
  assert.deepEqual(parseBotArgs(['monkey', '--seeds', '1,2, 3']).seeds, [1, 2, 3]);
  assert.deepEqual(parseBotArgs(['--seeds', '4,5', '--seed', '9']).seeds, [4, 5]);
});

test('parseBotArgs: multi kẹp trong 1..3, pinch trong 0..100', () => {
  assert.equal(parseBotArgs(['stress', '--multi', '2']).multi, 2);
  assert.equal(parseBotArgs(['stress', '--multi', '9']).multi, 3);
  assert.equal(parseBotArgs(['stress', '--multi', '0']).multi, 1);
  assert.equal(parseBotArgs(['monkey', '--pinch', '500']).pinch, 100);
  assert.equal(parseBotArgs(['monkey', '--pinch', '-3']).pinch, 0);
});

test('parseSeeds', () => {
  assert.deepEqual(parseSeeds('1,2,3'), [1, 2, 3]);
  assert.deepEqual(parseSeeds('1,x,3'), [1, 3]);
  assert.equal(parseSeeds(''), null);
  assert.equal(parseSeeds(undefined), null);
});

test('buildMonkeyArgs: pinch=0 giống lệnh cũ, pinch>0 thêm --pct-pinchzoom', () => {
  assert.deepEqual(buildMonkeyArgs('com.x', { events: 100, seed: 3 }), ['shell', 'monkey', '-p', 'com.x', '--throttle', '100', '--ignore-crashes', '--ignore-timeouts', '-s', '3', '100']);
  const p = buildMonkeyArgs('com.x', { events: 100, seed: 3, pinch: 20 });
  assert.ok(p.join(' ').includes('--pct-pinchzoom 20'));
  assert.equal(p[p.length - 1], '100');
  assert.equal(p[p.length - 2], '3');
});

test('buildStressLines: multi=1 giữ dạng cũ `input tap x y; sleep d`', () => {
  const l = buildStressLines({ taps: 3, rate: 10, pts: [{ x: 100, y: 200 }], rand: () => 0.5 });
  assert.equal(l.length, 3);
  for (const s of l) assert.match(s, /^input tap \d+ \d+; sleep 0\.10$/);
});

test('buildStressLines: multi=3 bắn 3 lệnh song song rồi wait, điểm khác nhau', () => {
  const pts = [
    { x: 100, y: 100 },
    { x: 500, y: 500 },
    { x: 900, y: 900 },
    { x: 1300, y: 300 },
  ];
  let s = 1;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const l = buildStressLines({ taps: 20, rate: 5, multi: 3, pts, rand });
  assert.equal(l.length, 20);
  for (const line of l) {
    const m = [...line.matchAll(/input tap (-?\d+) (-?\d+) &/g)];
    assert.equal(m.length, 3);
    assert.match(line, / wait; sleep 0\.20$/);
    // 3 điểm thuộc 3 target khác nhau (jitter ±10 nên so khoảng cách tới tâm)
    const idx = m.map((x) => pts.findIndex((p) => Math.abs(p.x - +x[1]) <= 10 && Math.abs(p.y - +x[2]) <= 10));
    assert.ok(idx.every((i) => i >= 0));
    assert.equal(new Set(idx).size, 3);
  }
});

test('buildStressLines: không có target -> random toàn màn, đủ k lệnh trong khung', () => {
  const l = buildStressLines({ taps: 5, rate: 10, multi: 2, pts: null, w: 2400, h: 1080, rand: Math.random });
  for (const line of l) {
    const m = [...line.matchAll(/input tap (\d+) (\d+) &/g)];
    assert.equal(m.length, 2);
    for (const x of m) assert.ok(+x[1] < 2400 && +x[2] < 1080);
  }
});

test('buildStressLines: ít target hơn multi -> bù bằng điểm random, vẫn đủ k lệnh', () => {
  const l = buildStressLines({ taps: 4, rate: 10, multi: 3, pts: [{ x: 100, y: 100 }], rand: Math.random });
  for (const line of l) assert.equal([...line.matchAll(/input tap/g)].length, 3);
});
