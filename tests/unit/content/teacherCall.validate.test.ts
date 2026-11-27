import { checkTeacherCall, type TeacherCallEnv, type VideoProbe } from '../../../tools/validate-content/teacherCall';
import { validate } from '../../../tools/validate-content';
import { goodCall } from '../teacher-call/fixtures';

const okProbe = (durationMs: number): VideoProbe => ({
  durationMs, videoCodec: 'h264', pixFmt: 'yuv420p', fps: 25, width: 528, height: 960, audioCodec: 'aac',
});
const isStub = (f: string) => /[\\/]stub[\\/]/.test(f);
const topics = [{ id: 'hello', teacherCall: 'hello' }, { id: 'animals' }];
const manifestOf = (calls: Record<string, unknown>) => ({ schemaVersion: 1, calls });

/** Env giả: mọi file tồn tại, ffprobe trả đúng thời lượng theo tên file. */
const env = (over: TeacherCallEnv = {}): TeacherCallEnv => ({
  manifest: manifestOf({ hello: goodCall() }),
  mode: 'stub', release: false, videoRoot: '/v',
  exists: () => true, size: () => 20 * 1024 * 1024,
  probe: (f) => okProbe(isStub(f) ? 10000 : 250200),
  posterSize: async () => ({ width: 540, height: 960, format: 'webp' }),
  creditsText: '## teacher-call\n', previousVersions: {},
  ...over,
});
const run = async (t = topics, e: TeacherCallEnv = env()) => {
  const errors: string[] = [], warnings: string[] = [];
  await checkTeacherCall(t, e, errors, warnings);
  return { errors, warnings };
};

describe('teacherCall validator', () => {
  it('hợp lệ thì không lỗi', async () => { expect((await run()).errors).toEqual([]); });

  it('V-01: schema sai hoặc khoá thừa cues', async () => {
    const r = await run(topics, env({ manifest: manifestOf({ hello: { ...goodCall(), cues: [] } }) }));
    expect(r.errors.join()).toMatch(/V-01/);
    expect((await run(topics, env({ manifest: { schemaVersion: 2, calls: {} } }))).errors.join()).toMatch(/V-01/);
  });

  it('V-02: topic khai báo mà manifest thiếu; manifest thừa; khác id', async () => {
    expect((await run(topics, env({ manifest: manifestOf({}) }))).errors.join()).toMatch(/không có trong manifest.calls/);
    expect((await run([{ id: 'hello' }], env())).errors.join()).toMatch(/chưa khai báo teacherCall/);
    expect((await run([{ id: 'hello', teacherCall: 'animals' }], env())).errors.join()).toMatch(/phải bằng id/);
    expect((await run([{ id: 'animals' }], env())).errors.join()).toMatch(/không thuộc chủ đề nào/);
  });

  it('V-03: thiếu mục credit teacher-call', async () => {
    expect((await run(topics, env({ creditsText: '# Ghi công' }))).errors.join()).toMatch(/V-03/);
    expect((await run(topics, env({ creditsText: null }))).errors.join()).toMatch(/V-03/);
  });

  it('V-04: thiếu stub/poster luôn là lỗi; thiếu full chỉ lỗi ở mode full hoặc release', async () => {
    const noFull = (f: string) => isStub(f) || !f.endsWith("hello.mp4");
    expect((await run(topics, env({ exists: noFull }))).errors).toEqual([]);
    expect((await run(topics, env({ exists: noFull, mode: 'full' }))).errors.join()).toMatch(/thiếu video full/);
    expect((await run(topics, env({ exists: noFull, release: true, mode: 'full' }))).errors.join()).toMatch(/thiếu video full/);
    expect((await run(topics, env({ exists: (f) => !isStub(f) }))).errors.join()).toMatch(/thiếu stub/);
    expect((await run(topics, env({ exists: (f) => !f.endsWith('.webp') }))).errors.join()).toMatch(/thiếu poster/);
  });

  it('V-05: thời lượng lệch quá 100 ms, codec, fps, audio, kích thước khác manifest', async () => {
    expect((await run(topics, env({ probe: (f) => okProbe(isStub(f) ? 10000 : 250200 + 99) }))).errors).toEqual([]);
    expect((await run(topics, env({ probe: (f) => okProbe(isStub(f) ? 10000 : 250200 + 101) }))).errors.join()).toMatch(/lệch manifest/);
    expect((await run(topics, env({ probe: () => ({ ...okProbe(10000), videoCodec: 'hevc' }) }))).errors.join()).toMatch(/h264/);
    expect((await run(topics, env({ probe: () => ({ ...okProbe(10000), fps: 30 }) }))).errors.join()).toMatch(/phải là 25/);
    expect((await run(topics, env({ probe: () => ({ ...okProbe(10000), audioCodec: 'mp3' }) }))).errors.join()).toMatch(/aac/);
    expect((await run(topics, env({ probe: () => ({ ...okProbe(10000), width: 480, height: 832 }) }))).errors.join()).toMatch(/khác manifest/);
  });

  it('V-05: không có ffprobe thì bỏ qua và chỉ cảnh báo một lần', async () => {
    const r = await run(topics, env({ probe: () => null }));
    expect(r.errors).toEqual([]);
    expect(r.warnings.filter((w) => /ffprobe/.test(w))).toHaveLength(1);
  });

  it('V-06..V-08, V-11 và dọc 9:16 (qua teacherCallRuleErrors)', async () => {
    const bad = (o: object) => run(topics, env({ manifest: manifestOf({ hello: goodCall(o) }) }));
    expect((await bad({ durationMs: 100_000, goodbyeAtMs: 95_000 })).errors.join()).toMatch(/durationMs/);
    expect((await bad({ goodbyeAtMs: 0 })).errors.join()).toMatch(/goodbyeAtMs/);
    expect((await bad({ goodbyeAtMs: 100_000 })).errors.join()).toMatch(/tạm biệt/);
    expect((await bad({ width: 960, height: 528 })).errors.join()).toMatch(/dọc/);
    expect((await bad({ stubDurationMs: 5000, stubGoodbyeAtMs: 4000 })).errors.join()).toMatch(/stubDurationMs/);
  });

  it('V-06: WARN khi ngoài [180000, 285000] nhưng trong khoảng FAIL', async () => {
    const r = await run(topics, env({ manifest: manifestOf({ hello: goodCall({ durationMs: 170_000, goodbyeAtMs: 165_000 }) }), probe: (f) => okProbe(isStub(f) ? 10000 : 170_000) }));
    expect(r.errors).toEqual([]);
    expect(r.warnings.join()).toMatch(/chỉ cảnh báo/);
  });

  it('V-12: poster nhỏ, sai tỉ lệ, không phải webp', async () => {
    expect((await run(topics, env({ posterSize: async () => ({ width: 270, height: 480, format: 'webp' }) }))).errors.join()).toMatch(/V-12/);
    expect((await run(topics, env({ posterSize: async () => ({ width: 960, height: 540, format: 'webp' }) }))).errors.join()).toMatch(/9:16/);
    expect((await run(topics, env({ posterSize: async () => ({ width: 540, height: 960, format: 'png' }) }))).errors.join()).toMatch(/WebP/);
    expect((await run(topics, env({ posterSize: async () => null }))).errors.join()).toMatch(/không đọc được poster/);
  });

  it('V-13: tổng dung lượng chỉ cảnh báo ở dev, FAIL ở release', async () => {
    const huge = { size: () => 500 * 1024 * 1024 };
    const dev = await run(topics, env(huge));
    expect(dev.errors).toEqual([]);
    expect(dev.warnings.join()).toMatch(/vượt ngân sách/);
    expect((await run(topics, env({ ...huge, release: true, mode: 'full' }))).errors.join()).toMatch(/V-13/);
    expect((await run(topics, env())).warnings.join()).toMatch(/báo cáo/);
  });

  it('V-14: version giảm hoặc ngày sai chỉ là cảnh báo', async () => {
    const r = await run(topics, env({ previousVersions: { hello: 3 }, manifest: manifestOf({ hello: goodCall({ generatedAt: '2026-02-31' }) }) }));
    expect(r.errors).toEqual([]);
    expect(r.warnings.join()).toMatch(/giảm so với/);
    expect(r.warnings.join()).toMatch(/không phải ngày hợp lệ/);
  });

  it('V-15: release với cờ stub thất bại', async () => {
    expect((await run(topics, env({ release: true, mode: 'stub' }))).errors.join()).toMatch(/V-15/);
    expect((await run(topics, env({ release: true, mode: 'full' }))).errors).toEqual([]);
  });

  it('propCues: thiếu ảnh hoặc mốc sai thời lượng đều thất bại', async () => {
    const missingImg = await run(topics, env({ propImageExists: (r) => r !== 'hello/hello' }));
    expect(missingImg.errors.join()).toMatch(/thiếu ảnh "hello\/hello"/);
    const badRange = await run(topics, env({
      manifest: manifestOf({
        hello: goodCall({ propCues: [{ id: 'x', startMs: 1000, endMs: 260000, image: 'hello/hello', label: 'Hello!', kind: 'phrase' }] }),
      }),
    }));
    expect(badRange.errors.join()).toMatch(/propCues x/);
  });
});

describe('validate() tích hợp', () => {
  it('nội dung truyền vào mà không có teacherCall env thì bỏ qua luật teacherCall (test cũ giữ nguyên)', async () => {
    const r = await validate({ content: { topics: [], items: [], lessons: [], lessonsV2: [], stickers: [], sharedVoice: [], errors: [] }, checkQuality: false });
    expect(r.errors.join()).not.toMatch(/teacher-call/);
  });
  it('có teacherCall env thì luật được chạy', async () => {
    const r = await validate({
      content: { topics: [], items: [], lessons: [], lessonsV2: [], stickers: [], sharedVoice: [], errors: [] },
      checkQuality: false, teacherCall: env(),
    });
    expect(r.errors.join()).toMatch(/không thuộc chủ đề nào/);
  });
  it('dữ liệu thật của repo hợp lệ (chế độ stub)', async () => {
    const r = await validate({ checkQuality: false, teacherCall: undefined });
    expect(r.errors.filter((e) => /teacher-call|teacherCall/.test(e))).toEqual([]);
  });
});
