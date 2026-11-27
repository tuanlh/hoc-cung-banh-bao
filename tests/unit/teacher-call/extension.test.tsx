import type { ResolvedLesson } from '../../../src/core/content';

const mockGetCall = jest.fn();
const mockTimer = { state: 'active', remainingMs: 1_000_000 };
jest.mock('../../../src/core/teacher-call/manifest', () => ({ getCall: (id: string) => mockGetCall(id) }));
jest.mock('../../../src/core/session-timer', () => ({ getSessionTimer: () => mockTimer, useSessionState: () => mockTimer.state }));
jest.mock('../../../src/features/teacher-call/TeacherCallFlow', () => ({ TeacherCallFlow: () => null }));

import { lessonEndExtensions } from '../../../src/extensions/lessonEnd';
import { registerExtensions } from '../../../src/app-shell/registerExtensions';
import { isTeacherCallAvailable, teacherCallExtension } from '../../../src/features/teacher-call';

const lesson = (kind: 'lesson' | 'review', topicId = 'hello') => ({ id: `${topicId}-${kind}`, kind, topicId }) as unknown as ResolvedLesson;
const CALL = { durationMs: 180_000, goodbyeAtMs: 170_000 };

describe('teacherCallExtension', () => {
  beforeEach(() => {
    mockGetCall.mockReset();
    mockTimer.state = 'active';
    mockTimer.remainingMs = 1_000_000;
  });

  it('đăng ký đúng một lần (idempotent)', () => {
    registerExtensions();
    registerExtensions();
    expect(lessonEndExtensions.filter((e) => e.id === 'teacher-call')).toHaveLength(1);
    expect(teacherCallExtension.id).toBe('teacher-call');
  });

  it('chỉ review có manifest+asset và đủ giờ', () => {
    mockGetCall.mockReturnValue(CALL);
    expect(isTeacherCallAvailable(lesson('review'))).toBe(true);
    expect(isTeacherCallAvailable(lesson('lesson'))).toBe(false);
  });

  it('không có cuộc gọi (thiếu asset/manifest) → không khả dụng', () => {
    mockGetCall.mockReturnValue(null);
    expect(isTeacherCallAvailable(lesson('review'))).toBe(false);
  });

  it('thiếu giờ hoặc phiên ending/locked → không khả dụng', () => {
    mockGetCall.mockReturnValue(CALL);
    mockTimer.remainingMs = CALL.durationMs + 59_000;
    expect(isTeacherCallAvailable(lesson('review'))).toBe(false);
    mockTimer.remainingMs = 1_000_000;
    for (const s of ['ending', 'locked']) {
      mockTimer.state = s;
      expect(isTeacherCallAvailable(lesson('review'))).toBe(false);
    }
  });
});
