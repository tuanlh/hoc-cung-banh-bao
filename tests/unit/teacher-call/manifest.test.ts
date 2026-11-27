import { activePropCue, createTeacherCalls, getCall, teacherCallTopicIds, currentTeacherCallMode } from '../../../src/core/teacher-call/manifest';
import { goodCall } from './fixtures';

const manifest = (calls: Record<string, unknown>) => ({ schemaVersion: 1, calls });
const base = () => ({
  manifest: manifest({ hello: goodCall(), animals: goodCall() }),
  videos: { hello: 11, animals: 12 }, posters: { hello: 21, animals: 22 },
});

describe('createTeacherCalls: chọn asset theo cờ', () => {
  it('stub: lấy stubDurationMs/stubGoodbyeAtMs/stubPropCues', () => {
    const c = createTeacherCalls({ ...base(), mode: 'stub' });
    expect(c.getCall('hello')).toEqual({
      topicId: 'hello', source: 11, durationMs: 10000, goodbyeAtMs: 2746, poster: 21, aiGenerated: true,
      propCues: goodCall().stubPropCues,
    });
  });
  it('full: lấy durationMs/goodbyeAtMs/propCues', () => {
    const c = createTeacherCalls({ ...base(), mode: 'full' });
    expect(c.getCall('hello')).toMatchObject({ source: 11, durationMs: 250200, goodbyeAtMs: 242946, propCues: goodCall().propCues });
    expect(c.topicIds().sort()).toEqual(['animals', 'hello']);
  });
  it('chủ đề không có cuộc gọi hoặc thiếu asset thì null (ô "gọi cô" ẩn)', () => {
    const c = createTeacherCalls({ ...base(), videos: { hello: 11 }, mode: 'stub' });
    expect(c.getCall('numbers')).toBeNull();
    expect(c.getCall('animals')).toBeNull();
    expect(c.getCall('toString')).toBeNull();
    expect(c.topicIds()).toEqual(['hello']);
  });
  it('manifest sai schema thì mọi chủ đề null, ghi log, không ném', () => {
    const log = jest.fn();
    const c = createTeacherCalls({ ...base(), manifest: { schemaVersion: 9 }, mode: 'stub' }, log);
    expect(c.getCall('hello')).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
  });
  it('manifest vi phạm luật (không dọc) thì coi như không có cuộc gọi', () => {
    const log = jest.fn();
    const c = createTeacherCalls({ ...base(), manifest: manifest({ hello: goodCall({ width: 960, height: 528 }) }), mode: 'stub' }, log);
    expect(c.getCall('hello')).toBeNull();
    expect(log).toHaveBeenCalled();
  });
});

describe('getCall (manifest + asset sinh bởi content:build)', () => {
  it('mặc định stub và 6 chủ đề đều resolve được', () => {
    expect(currentTeacherCallMode()).toBe('stub');
    expect(teacherCallTopicIds().sort()).toEqual(['alphabet', 'animals', 'fruits-food', 'hello', 'numbers', 'things-toys']);
    const c = getCall('hello')!;
    expect(c.aiGenerated).toBe(true);
    expect(c.durationMs).toBeGreaterThanOrEqual(8000);
    expect(c.goodbyeAtMs).toBeGreaterThan(0);
    expect(c.propCues?.length).toBeGreaterThan(0);
  });
  it('chủ đề lạ thì null', () => { expect(getCall('nope')).toBeNull(); });
});

describe('activePropCue', () => {
  const cues = [
    { id: 'a', startMs: 1000, endMs: 3000, image: 'fruits-food/apple', label: 'apple', kind: 'word' as const },
    { id: 'b', startMs: 4000, endMs: 6000, listenStartMs: 5000, image: 'fruits-food/banana', label: 'banana', kind: 'word' as const },
  ];
  it('trả về đúng cue trong khoảng [startMs, endMs), null ngoài khoảng', () => {
    expect(activePropCue(cues, 999)).toBeNull();
    expect(activePropCue(cues, 1000)?.id).toBe('a');
    expect(activePropCue(cues, 2999)?.id).toBe('a');
    expect(activePropCue(cues, 3000)).toBeNull();
    expect(activePropCue(cues, 4500)?.id).toBe('b');
    expect(activePropCue(cues, 6000)).toBeNull();
  });
});
