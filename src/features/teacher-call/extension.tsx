import React from 'react';
import type { ResolvedLesson } from '../../core/content';
import { getSessionTimer } from '../../core/session-timer';
import { eligibility } from '../../core/teacher-call/eligibility';
import { getCall } from '../../core/teacher-call/manifest';
import type { LessonEndExtension } from '../../extensions/lessonEnd';
import type { CameraDecisionUi } from './CameraDecision';
import { TeacherCallFlow } from './TeacherCallFlow';

export const TEACHER_CALL_ID = 'teacher-call';

let cameraDecisionUi: CameraDecisionUi | undefined;
/** Tiêm ParentGate & ConsentScreen từ app-shell để extension không import chéo sang parent-zone. */
export function setCameraDecisionUi(ui: CameraDecisionUi): void {
  cameraDecisionUi = ui;
}

/** Cuộc gọi cô giáo sau bài review cuối chủ đề (FR-001/007): review + manifest + asset + đủ giờ chơi. */
export function isTeacherCallAvailable(lesson: ResolvedLesson): boolean {
  if (lesson.kind !== 'review') return false;
  const call = getCall(lesson.topicId);
  if (!call) return false;
  const t = getSessionTimer();
  return eligibility(t.state, t.remainingMs, call.durationMs, true);
}

export const teacherCallExtension: LessonEndExtension = {
  id: TEACHER_CALL_ID,
  isAvailable: isTeacherCallAvailable,
  Component: ({ lesson, onDone }) => {
    const call = getCall(lesson.topicId);
    if (!call) {
      // Không thể xảy ra (isAvailable đã kiểm); phòng thủ: không treo.
      setTimeout(onDone, 0);
      return null;
    }
    return (
      <TeacherCallFlow
        call={call}
        onDone={onDone}
        ParentGate={cameraDecisionUi?.ParentGate}
        ConsentScreen={cameraDecisionUi?.ConsentScreen}
      />
    );
  },
};
