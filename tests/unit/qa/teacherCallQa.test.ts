import { parseQaUrl } from '../../../src/core/qa/params';
import { createTeacherCalls } from '../../../src/core/teacher-call/manifest';
import { BAD_MANIFESTS } from '../../../src/dev/qa/fixtures/teacherCall';
import { buildProgressFixture, type LessonRef } from '../../../src/dev/qa/fixtures/progress';
import { ROUTE_MARKERS, screenMarkerId } from '../../../src/dev/qa/screens';

declare const global: { __DEV__: boolean };

describe('parseQaUrl teacher-call', () => {
  it('đọc screen/topic/camera/assets', () => {
    const l = parseQaUrl('banhbao://qa?screen=teacher-call&topic=animals&camera=off&assets=stub&progress=review-done');
    expect(l).toMatchObject({ screen: 'teacher-call', topic: 'animals', camera: 'off', assets: 'stub', progress: 'review-done' });
  });
  it('camera on; giá trị sai bị bỏ; assets chỉ nhận stub', () => {
    expect(parseQaUrl('banhbao://qa?screen=teacher-call&camera=on')?.camera).toBe('on');
    const l = parseQaUrl('banhbao://qa?screen=teacher-call&camera=maybe&assets=full');
    expect(l?.camera).toBeUndefined();
    expect(l?.assets).toBeUndefined();
    expect(l?.topic).toBeUndefined();
  });
});

describe('marker teacher-call', () => {
  it('route TeacherCall -> screen-teacher-call', () => {
    expect(ROUTE_MARKERS.TeacherCall).toBe('screen-teacher-call');
    expect(screenMarkerId({ route: 'TeacherCall', overlay: null, parent: null, locked: false })).toBe('screen-teacher-call');
  });
});

describe('fixture tiến độ review-done', () => {
  const lessons: LessonRef[] = [
    { id: 'a1', topicId: 'a', gameType: 'find-it' },
    { id: 'a-review', topicId: 'a', gameType: 'find-it' },
    { id: 'b1', topicId: 'b', gameType: 'find-it' },
    { id: 'b-review', topicId: 'b', gameType: 'find-it' },
  ];
  it('mặc định: chỉ chủ đề đầu xong, gồm bài review', () => {
    const f = buildProgressFixture('review-done', lessons, 'now');
    expect(Object.keys(f.lessons).sort()).toEqual(['a-review', 'a1']);
  });
  it('theo topicId', () => {
    const f = buildProgressFixture('review-done', lessons, 'now', 'b');
    expect(Object.keys(f.lessons).sort()).toEqual(['b-review', 'b1']);
  });
});

describe('fixture manifest lỗi', () => {
  it.each(Object.keys(BAD_MANIFESTS))('%s -> không có cuộc gọi, không crash', (k) => {
    const log = jest.fn();
    const t = createTeacherCalls({ manifest: BAD_MANIFESTS[k], videos: { a: 1 }, posters: { a: 2 }, mode: 'stub' }, log);
    expect(t.getCall('a')).toBeNull();
    expect(t.topicIds()).toEqual([]);
  });
});

describe('qaEvent cuộc gọi', () => {
  const emit = () => {
    let mod!: typeof import('../../../src/core/qa/events');
    jest.isolateModules(() => { mod = require('../../../src/core/qa/events'); });
    const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    for (const e of ['call_incoming', 'call_rotate_portrait', 'call_start', 'call_end_tap', 'call_ended_screen', 'call_rotate_landscape', 'call_end']) {
      mod.qaEvent(e, { topic: 'a' });
    }
    const out = spy.mock.calls.map((c) => c[0] as string);
    spy.mockRestore();
    return out;
  };
  it('QA bật: phát đủ 7 sự kiện', () => {
    const lines = emit();
    expect(lines).toHaveLength(7);
    expect(JSON.parse(lines[0].slice('QA_EVT '.length))).toMatchObject({ e: 'call_incoming', topic: 'a' });
  });
  it('QA tắt: no-op', () => {
    const prevDev = global.__DEV__;
    const prevE2e = process.env.EXPO_PUBLIC_E2E;
    global.__DEV__ = false;
    delete process.env.EXPO_PUBLIC_E2E;
    try {
      expect(emit()).toHaveLength(0);
    } finally {
      global.__DEV__ = prevDev;
      if (prevE2e !== undefined) process.env.EXPO_PUBLIC_E2E = prevE2e;
    }
  });
});
