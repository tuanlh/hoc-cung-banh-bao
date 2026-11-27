import { storage } from '../../../src/core/storage';
import { STATE_KEY, emptyState, sanitizeState, useTeacherCallState, type TeacherCallState } from '../../../src/core/teacher-call/state';
import { useTeacherCallPrefs } from '../../../src/core/teacher-call/prefs';
import { useProgress } from '../../../src/core/progress';

beforeEach(() => { useTeacherCallState.getState().reset(); });

describe('useTeacherCallState.record', () => {
  it('completed: tăng completedCount, ghi firstCompletedAt lần đầu và giữ nguyên sau đó', () => {
    const r = useTeacherCallState.getState().record;
    r('hello', 'completed', 1, new Date('2026-11-20T10:00:00Z'));
    r('hello', 'completed', 2, new Date('2026-11-21T10:00:00Z'));
    expect(useTeacherCallState.getState().calls.hello).toEqual({
      topicId: 'hello', lastOutcome: 'completed', completedCount: 2, firstCompletedAt: '2026-11-20T10:00:00.000Z',
      lastOpenedAt: '2026-11-21T10:00:00.000Z', manifestVersion: 2,
    });
  });
  it.each(['skipped', 'aborted', 'failed'] as const)('%s: không tăng completedCount, không đặt firstCompletedAt', (o) => {
    useTeacherCallState.getState().record('animals', o, 1);
    const c = useTeacherCallState.getState().calls.animals;
    expect(c.completedCount).toBe(0);
    expect(c.firstCompletedAt).toBeUndefined();
    expect(c.lastOutcome).toBe(o);
  });
  it('bỏ lỡ sau khi đã xem trọn vẫn giữ completedCount', () => {
    const r = useTeacherCallState.getState().record;
    r('hello', 'completed', 1);
    r('hello', 'aborted', 1);
    expect(useTeacherCallState.getState().calls.hello).toMatchObject({ lastOutcome: 'aborted', completedCount: 1 });
  });
  it('lưu MMKV', () => {
    useTeacherCallState.getState().record('hello', 'completed', 1);
    expect(storage.getJson<TeacherCallState>(STATE_KEY)!.calls.hello.completedCount).toBe(1);
  });
});

describe('sanitizeState', () => {
  it('bỏ bản ghi hỏng, giữ bản ghi tốt', () => {
    const s = sanitizeState({
      schemaVersion: 1,
      calls: {
        ok: { topicId: 'ok', lastOutcome: 'completed', completedCount: 1, lastOpenedAt: 'x', manifestVersion: 1 },
        bad1: { topicId: 'bad1', lastOutcome: 'weird', completedCount: 1, lastOpenedAt: 'x', manifestVersion: 1 },
        bad2: { topicId: 'bad2', lastOutcome: 'failed', completedCount: -1, lastOpenedAt: 'x', manifestVersion: 1 },
        bad3: null,
      },
    } as unknown as TeacherCallState);
    expect(Object.keys(s.calls)).toEqual(['ok']);
  });
  it('rỗng khi calls không phải object', () => {
    expect(sanitizeState({ schemaVersion: 1, calls: 5 } as unknown as TeacherCallState)).toEqual(emptyState());
  });
});

describe('"Xoá tiến độ" của khu phụ huynh', () => {
  it('xoá teacherCallState nhưng giữ teacherCallPrefs', () => {
    useTeacherCallPrefs.getState().consent();
    useTeacherCallState.getState().record('hello', 'completed', 1);
    useProgress.getState().reset();
    expect(useTeacherCallState.getState().calls).toEqual({});
    expect(storage.getJson<TeacherCallState>(STATE_KEY)).toEqual({ schemaVersion: 1, calls: {} });
    expect(useTeacherCallPrefs.getState().consentVersion).toBe(1);
  });
});
