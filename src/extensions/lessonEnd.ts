import type { ComponentType } from 'react';
import type { ResolvedLesson } from '../core/content';

/** Điểm mở rộng Phase 2 (cô giáo gọi video): Phase 1 để rỗng. */
export interface LessonEndExtension {
  id: string;
  isAvailable(lesson: ResolvedLesson): boolean;
  Component: ComponentType<{ lesson: ResolvedLesson; onDone(): void }>;
}

export const lessonEndExtensions: LessonEndExtension[] = [];
