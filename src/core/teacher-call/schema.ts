import { z } from 'zod';

/**
 * Contract: specs/002-teacher-video-call/contracts/teacher-call-manifest.md.
 * Dùng chung cho validator (tools/validate-content) và runtime (manifest.ts). Cuộc gọi là video DỌC 9:16 một chiều:
 * không còn cue/stubCues/fit blur|letterbox (QĐ-9, 2026-11-20), nhưng có `propCues`/`stubPropCues` đồng bộ đạo cụ
 * Show-and-Tell theo lời cô Anna (chỉ hiển thị + rung/lấp lánh thị giác, không chấm điểm).
 */
const kebab = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id phải là kebab-case ASCII');
/** Tham chiếu tương đối `assets/video/` hoặc `assets/images/`, không đuôi. */
const AssetRef = z.string().regex(/^[a-z0-9\-/]+$/);
const LabelText = z.string().regex(/^[A-Za-z0-9 '!?.,-]+$/);
const nonEmpty = z.string().trim().min(1);

export const PropCueSchema = z.strictObject({
  id: nonEmpty,
  startMs: z.number().int().min(0),
  endMs: z.number().int().positive(),
  listenStartMs: z.number().int().min(0).optional(),
  image: AssetRef,
  label: LabelText,
  kind: z.enum(['word', 'letter', 'number', 'phrase']),
});
export type PropCue = z.infer<typeof PropCueSchema>;

export const TeacherCallSchema = z.strictObject({
  version: z.number().int().min(1),
  aiGenerated: z.literal(true),
  model: z.strictObject({ name: nonEmpty, version: nonEmpty, license: nonEmpty }),
  generatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  videoFile: AssetRef,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  orientation: z.literal('portrait'),
  aspect: z.literal('9:16'),
  fit: z.literal('cover'),
  durationMs: z.number().int().positive(),
  poster: AssetRef,
  goodbyeAtMs: z.number().int().positive(),
  stubFile: AssetRef,
  stubDurationMs: z.number().int().positive(),
  stubGoodbyeAtMs: z.number().int().positive(),
  propCues: z.array(PropCueSchema),
  stubPropCues: z.array(PropCueSchema),
});
export type TeacherCall = z.infer<typeof TeacherCallSchema>;

export const TeacherCallManifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  calls: z.record(kebab, TeacherCallSchema),
});
export type TeacherCallManifest = z.infer<typeof TeacherCallManifestSchema>;

export type TeacherCallAssetMode = 'stub' | 'full';

/** Ngưỡng (ms) của contract V-06, V-08, V-11. */
export const CALL_LIMITS = {
  durationFail: [150_000, 300_000],
  durationWarn: [180_000, 285_000],
  goodbyeMaxMs: 15_000,
  stubDuration: [8_000, 15_000],
  aspect: 9 / 16,
  aspectTolerance: 0.02,
} as const;

function propCueErrors(cues: readonly PropCue[], maxMs: number, field: string): string[] {
  const e: string[] = [];
  let prevEnd = 0;
  for (const q of cues) {
    if (q.startMs < 0 || q.startMs >= q.endMs || q.endMs > maxMs) {
      e.push(`${field} ${q.id}: [${q.startMs}, ${q.endMs}] phải thuộc [0, ${maxMs}] với startMs < endMs`);
    }
    if (q.startMs < prevEnd) {
      e.push(`${field} ${q.id}: chồng mốc ${q.startMs} < ${prevEnd}`);
    }
    if (q.listenStartMs !== undefined && (q.listenStartMs < q.startMs || q.listenStartMs >= q.endMs)) {
      e.push(`${field} ${q.id}: listenStartMs ${q.listenStartMs} phải thuộc [${q.startMs}, ${q.endMs})`);
    }
    prevEnd = q.endMs;
  }
  return e;
}

/** Luật FAIL không cần đọc file (V-05 phần manifest, V-06, V-07, V-08, V-11, propCues). Rỗng = hợp lệ. */
export function teacherCallRuleErrors(c: TeacherCall): string[] {
  const e: string[] = [];
  if (c.height <= c.width) e.push(`video phải dọc (height > width), hiện ${c.width}x${c.height}`);
  if (Math.abs(c.width / c.height - CALL_LIMITS.aspect) > CALL_LIMITS.aspectTolerance)
    e.push(`video phải 9:16 (±0,02), hiện ${c.width}x${c.height}`);
  const [dMin, dMax] = CALL_LIMITS.durationFail;
  if (c.durationMs < dMin || c.durationMs > dMax) e.push(`durationMs ${c.durationMs} ngoài [${dMin}, ${dMax}]`);
  if (c.goodbyeAtMs <= 0 || c.goodbyeAtMs > c.durationMs) e.push(`goodbyeAtMs ${c.goodbyeAtMs} phải thuộc (0, durationMs]`);
  else if (c.durationMs - c.goodbyeAtMs > CALL_LIMITS.goodbyeMaxMs)
    e.push(`đoạn tạm biệt ${c.durationMs - c.goodbyeAtMs} ms > ${CALL_LIMITS.goodbyeMaxMs} ms`);
  const [sMin, sMax] = CALL_LIMITS.stubDuration;
  if (c.stubDurationMs < sMin || c.stubDurationMs > sMax) e.push(`stubDurationMs ${c.stubDurationMs} ngoài [${sMin}, ${sMax}]`);
  if (c.stubGoodbyeAtMs > c.stubDurationMs) e.push(`stubGoodbyeAtMs ${c.stubGoodbyeAtMs} phải thuộc (0, stubDurationMs]`);
  else if (c.stubDurationMs - c.stubGoodbyeAtMs > CALL_LIMITS.goodbyeMaxMs)
    e.push(`đoạn tạm biệt của stub > ${CALL_LIMITS.goodbyeMaxMs} ms`);
  e.push(...propCueErrors(c.propCues, c.durationMs, 'propCues'));
  e.push(...propCueErrors(c.stubPropCues, c.stubDurationMs, 'stubPropCues'));
  return e;
}

/** Cảnh báo mềm V-06 (ngoài [180000, 285000] nhưng trong khoảng FAIL). */
export function teacherCallWarnings(c: TeacherCall): string[] {
  const [wMin, wMax] = CALL_LIMITS.durationWarn;
  const [dMin, dMax] = CALL_LIMITS.durationFail;
  return c.durationMs >= dMin && c.durationMs <= dMax && (c.durationMs < wMin || c.durationMs > wMax)
    ? [`durationMs ${c.durationMs} ngoài [${wMin}, ${wMax}] (chỉ cảnh báo)`]
    : [];
}
