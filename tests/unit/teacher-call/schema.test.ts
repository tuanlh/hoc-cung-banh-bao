import fs from 'node:fs';
import path from 'node:path';
import { TeacherCallManifestSchema, teacherCallRuleErrors, teacherCallWarnings } from '../../../src/core/teacher-call/schema';
import { TopicSchema } from '../../../src/core/content/schema';
import { goodCall } from './fixtures';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

describe('TeacherCallManifestSchema', () => {
  it('manifest thật (content/teacher-call/manifest.json) parse được và qua luật', () => {
    const r = TeacherCallManifestSchema.safeParse(readJson('content/teacher-call/manifest.json'));
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(Object.keys(r.data.calls).sort()).toEqual(['alphabet', 'animals', 'fruits-food', 'hello', 'numbers', 'things-toys']);
    for (const [id, c] of Object.entries(r.data.calls)) expect({ id, e: teacherCallRuleErrors(c) }).toEqual({ id, e: [] });
  });

  const wrap = (c: unknown) => ({ schemaVersion: 1, calls: { hello: c } });
  it('ví dụ hợp lệ', () => { expect(TeacherCallManifestSchema.safeParse(wrap(goodCall())).success).toBe(true); });
  it('schemaVersion khác 1 thì lỗi', () => {
    expect(TeacherCallManifestSchema.safeParse({ schemaVersion: 2, calls: {} }).success).toBe(false);
  });
  it.each(['cues', 'stubCues'])('khoá thừa %s bị từ chối (strict)', (k) => {
    expect(TeacherCallManifestSchema.safeParse(wrap({ ...goodCall(), [k]: [] })).success).toBe(false);
  });
  it.each([
    ['fit', 'blur'], ['fit', 'letterbox'], ['aiGenerated', false], ['orientation', 'landscape'], ['aspect', '16:9'],
  ])('%s=%s bị từ chối', (k, v) => {
    expect(TeacherCallManifestSchema.safeParse(wrap({ ...goodCall(), [k]: v })).success).toBe(false);
  });
  it('model rỗng, generatedAt sai định dạng, khoá chủ đề không kebab đều lỗi', () => {
    expect(TeacherCallManifestSchema.safeParse(wrap(goodCall({ model: { name: '', version: '1', license: 'x' } }))).success).toBe(false);
    expect(TeacherCallManifestSchema.safeParse(wrap(goodCall({ generatedAt: '20/11/2026' }))).success).toBe(false);
    expect(TeacherCallManifestSchema.safeParse({ schemaVersion: 1, calls: { 'Bad Id': goodCall() } }).success).toBe(false);
  });
});

describe('teacherCallRuleErrors / teacherCallWarnings', () => {
  it('hợp lệ thì không lỗi, không cảnh báo', () => {
    expect(teacherCallRuleErrors(goodCall())).toEqual([]);
    expect(teacherCallWarnings(goodCall())).toEqual([]);
  });
  it('dọc 9:16', () => {
    expect(teacherCallRuleErrors(goodCall({ width: 960, height: 528 })).join()).toMatch(/dọc/);
    expect(teacherCallRuleErrors(goodCall({ width: 600, height: 960 })).join()).toMatch(/9:16/);
  });
  it('V-06: FAIL ngoài [150000,300000], WARN ngoài [180000,285000]', () => {
    expect(teacherCallRuleErrors(goodCall({ durationMs: 149_999, goodbyeAtMs: 140_000 })).join()).toMatch(/durationMs/);
    expect(teacherCallRuleErrors(goodCall({ durationMs: 300_001, goodbyeAtMs: 295_000 })).join()).toMatch(/durationMs/);
    const w = goodCall({ durationMs: 170_000, goodbyeAtMs: 165_000 });
    expect(teacherCallRuleErrors(w)).toEqual([]);
    expect(teacherCallWarnings(w)).toHaveLength(1);
    expect(teacherCallWarnings(goodCall({ durationMs: 290_000, goodbyeAtMs: 285_000 }))).toHaveLength(1);
  });
  it('V-07/V-08: goodbyeAtMs trong (0,durationMs] và đoạn tạm biệt <= 15 s', () => {
    expect(teacherCallRuleErrors(goodCall({ goodbyeAtMs: 250_201 })).join()).toMatch(/goodbyeAtMs/);
    expect(teacherCallRuleErrors(goodCall({ goodbyeAtMs: 250_200 }))).toEqual([]);
    expect(teacherCallRuleErrors(goodCall({ goodbyeAtMs: 235_199 })).join()).toMatch(/tạm biệt/);
    expect(teacherCallRuleErrors(goodCall({ goodbyeAtMs: 235_200 }))).toEqual([]);
  });
  it('V-11: stub 8-15 s, goodbye hợp lệ', () => {
    expect(teacherCallRuleErrors(goodCall({ stubDurationMs: 7_999, stubGoodbyeAtMs: 5000 })).join()).toMatch(/stubDurationMs/);
    expect(teacherCallRuleErrors(goodCall({ stubDurationMs: 15_001, stubGoodbyeAtMs: 14_000 })).join()).toMatch(/stubDurationMs/);
    expect(teacherCallRuleErrors(goodCall({ stubGoodbyeAtMs: 10_001 })).join()).toMatch(/stubGoodbyeAtMs/);
  });
  it('propCues/stubPropCues: hợp lệ trong durationMs, không chồng mốc, listenStartMs hợp lệ', () => {
    expect(teacherCallRuleErrors(goodCall({
      propCues: [{ id: 'bad', startMs: 5000, endMs: 5000, image: 'hello/hello', label: 'Hello!', kind: 'phrase' }],
    })).join()).toMatch(/propCues/);
    expect(teacherCallRuleErrors(goodCall({
      propCues: [{ id: 'over', startMs: 250000, endMs: 250300, image: 'hello/hello', label: 'Hello!', kind: 'phrase' }],
    })).join()).toMatch(/propCues/);
    expect(teacherCallRuleErrors(goodCall({
      propCues: [
        { id: 'a', startMs: 1000, endMs: 3000, image: 'hello/hello', label: 'Hello!', kind: 'phrase' },
        { id: 'b', startMs: 2900, endMs: 4000, image: 'hello/goodbye', label: 'Goodbye!', kind: 'phrase' },
      ],
    })).join()).toMatch(/chồng mốc/);
    expect(teacherCallRuleErrors(goodCall({
      stubPropCues: [{ id: 's', startMs: 1000, endMs: 2000, listenStartMs: 2000, image: 'hello/hello', label: 'Hello!', kind: 'phrase' }],
    })).join()).toMatch(/listenStartMs/);
  });
});

describe('Topic.teacherCall', () => {
  const topic = {
    id: 'hello', order: 1, icon: 'icons/hello', color: '#9BF6FF', introVoice: { vi: 'x' }, nameVoiceEn: 'en/hello', lessons: ['hello-talk'],
  };
  it('tuỳ chọn, kebab-case', () => {
    expect(TopicSchema.safeParse(topic).success).toBe(true);
    expect(TopicSchema.safeParse({ ...topic, teacherCall: 'hello' }).success).toBe(true);
    expect(TopicSchema.safeParse({ ...topic, teacherCall: 'Hello Call' }).success).toBe(false);
  });
  it('topics.json thật: 6 chủ đề đều khai báo teacherCall = id', () => {
    const topics = readJson('content/topics.json') as { id: string; teacherCall?: string }[];
    expect(topics.map((t) => t.teacherCall)).toEqual(topics.map((t) => t.id));
    expect(topics).toHaveLength(6);
  });
});
