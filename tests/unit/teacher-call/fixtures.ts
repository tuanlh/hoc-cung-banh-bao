import type { TeacherCall } from '../../../src/core/teacher-call/schema';

/** Cuộc gọi hợp lệ dùng chung cho test (khớp ví dụ của contract + propCues). */
export const goodCall = (over: Partial<TeacherCall> = {}): TeacherCall => ({
  version: 1, aiGenerated: true,
  model: { name: 'InfiniteTalk', version: '2025-08', license: 'Apache-2.0' },
  generatedAt: '2026-11-20', videoFile: 'teacher-call/hello', width: 528, height: 960, orientation: 'portrait', aspect: '9:16',
  fit: 'cover', durationMs: 250200, poster: 'teacher-call/posters/hello', goodbyeAtMs: 242946,
  stubFile: 'teacher-call/stub/hello', stubDurationMs: 10000, stubGoodbyeAtMs: 2746,
  propCues: [
    { id: 'teach-1-hello', startMs: 53580, endMs: 62640, listenStartMs: 58860, image: 'hello/hello', label: 'Hello!', kind: 'phrase' },
  ],
  stubPropCues: [
    { id: 'stub-hello', startMs: 800, endMs: 3600, listenStartMs: 2200, image: 'hello/hello', label: 'Hello!', kind: 'phrase' },
  ],
  ...over,
});
