import { lessonEndExtensions } from '../extensions/lessonEnd';
import { teacherCallExtension } from '../features/teacher-call';

/** Đăng ký các LessonEndExtension (idempotent). Gọi một lần ở app-shell. */
export function registerExtensions(): void {
  if (!lessonEndExtensions.some((e) => e.id === teacherCallExtension.id)) lessonEndExtensions.push(teacherCallExtension);
}
