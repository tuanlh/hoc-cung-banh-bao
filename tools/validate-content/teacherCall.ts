// Luật teacherCall của content:validate (FR-018; contract specs/002-teacher-video-call/contracts/teacher-call-manifest.md V-01..V-15).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { findAsset } from '../lib/content';
import {
  CALL_LIMITS, TeacherCallManifestSchema, teacherCallRuleErrors, teacherCallWarnings,
  type TeacherCall, type TeacherCallAssetMode,
} from '../../src/core/teacher-call/schema';

export interface VideoProbe {
  durationMs: number;
  videoCodec?: string;
  pixFmt?: string;
  fps?: number;
  width?: number;
  height?: number;
  audioCodec?: string;
}

export interface TeacherCallEnv {
  /** Nội dung manifest (đã JSON.parse). `undefined` = đọc content/teacher-call/manifest.json (không có file → coi như chưa có). */
  manifest?: unknown;
  /** Mặc định: env TEACHER_CALL_ASSETS (rỗng → stub). */
  mode?: TeacherCallAssetMode;
  /** Mặc định: APP_VARIANT === 'release'. */
  release?: boolean;
  /** Gốc assets/video (mặc định `<cwd>/assets/video`). */
  videoRoot?: string;
  exists?: (abs: string) => boolean;
  size?: (abs: string) => number;
  /** null = không có ffprobe (hoặc lỗi đọc) → bỏ qua V-05 kèm cảnh báo. */
  probe?: (abs: string) => VideoProbe | null;
  /** Kích thước poster; null = không đọc được. */
  posterSize?: (abs: string) => Promise<{ width: number; height: number; format?: string } | null>;
  /** Nội dung assets/video/CREDITS.md; null = không có file; undefined = đọc file. */
  creditsText?: string | null;
  /** `version` đã commit trước đó theo topicId (V-14); undefined = đọc git. */
  previousVersions?: Record<string, number>;
  /** Kiểm tra ảnh propCues có tồn tại trong bundle hay không; mặc định dùng findAsset('image', ref). */
  propImageExists?: (ref: string) => boolean;
}

export const MAX_BASE_BUDGET_MB = 450;
export const MAX_MB_PER_MINUTE = 8;
const MB = 1024 * 1024;

export function ffprobeFile(abs: string): VideoProbe | null {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries',
    'stream=codec_type,codec_name,pix_fmt,width,height,r_frame_rate:format=duration', '-of', 'json', abs], { encoding: 'utf8', timeout: 30000 });
  if (r.error || r.status !== 0) return null;
  try {
    const j = JSON.parse(String(r.stdout)) as {
      streams?: { codec_type?: string; codec_name?: string; pix_fmt?: string; width?: number; height?: number; r_frame_rate?: string }[];
      format?: { duration?: string };
    };
    const dur = Number.parseFloat(j.format?.duration ?? '');
    if (!Number.isFinite(dur)) return null;
    const v = j.streams?.find((s) => s.codec_type === 'video');
    const a = j.streams?.find((s) => s.codec_type === 'audio');
    const [n, d] = (v?.r_frame_rate ?? '').split('/').map(Number);
    return {
      durationMs: Math.round(dur * 1000), videoCodec: v?.codec_name, pixFmt: v?.pix_fmt,
      fps: n && d ? n / d : undefined, width: v?.width, height: v?.height, audioCodec: a?.codec_name,
    };
  } catch { return null; }
}

function previousVersionsFromGit(): Record<string, number> {
  const r = spawnSync('git', ['show', 'HEAD:content/teacher-call/manifest.json'], { encoding: 'utf8', timeout: 15000 });
  if (r.error || r.status !== 0) return {};
  try {
    const j = JSON.parse(String(r.stdout)) as { calls?: Record<string, { version?: number }> };
    return Object.fromEntries(Object.entries(j.calls ?? {}).flatMap(([k, v]) => typeof v.version === 'number' ? [[k, v.version]] : []));
  } catch { return {}; }
}

const validDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export async function checkTeacherCall(
  topics: { id: string; teacherCall?: string }[], env: TeacherCallEnv, errors: string[], warnings: string[],
): Promise<void> {
  const cwd = process.cwd();
  const exists = env.exists ?? fs.existsSync;
  const sizeOf = env.size ?? ((f: string) => fs.statSync(f).size);
  const probe = env.probe ?? ffprobeFile;
  const propImageExists = env.propImageExists ?? (env.exists ? (ref: string) => env.exists!(path.join(cwd, 'assets', 'images', `${ref}.webp`)) : (ref: string) => Boolean(findAsset('image', ref)));
  const mode: TeacherCallAssetMode = env.mode ?? (process.env.TEACHER_CALL_ASSETS === 'full' ? 'full' : 'stub');
  const release = env.release ?? process.env.APP_VARIANT === 'release';
  const videoRoot = env.videoRoot ?? path.join(cwd, 'assets', 'video');
  const declared = topics.filter((t) => t.teacherCall !== undefined);

  let raw = env.manifest;
  if (raw === undefined) {
    const f = path.join(cwd, 'content', 'teacher-call', 'manifest.json');
    if (fs.existsSync(f)) {
      try { raw = JSON.parse(fs.readFileSync(f, 'utf8')); }
      catch (e) { errors.push(`teacher-call/manifest.json: JSON hỏng (${(e as Error).message})`); return; }
    }
  }
  if (raw === undefined) {
    for (const t of declared) errors.push(`topic ${t.id}: teacherCall "${t.teacherCall}" nhưng thiếu content/teacher-call/manifest.json (V-02)`);
    if (release || mode === 'full') errors.push('thiếu content/teacher-call/manifest.json ở build release/full (V-15)');
    return;
  }

  // V-01
  const parsed = TeacherCallManifestSchema.safeParse(raw);
  if (!parsed.success) {
    for (const is of parsed.error.issues) errors.push(`teacher-call/manifest.json: ${is.path.join('.')} ${is.message} (V-01)`);
    return;
  }
  const calls = parsed.data.calls;

  // V-02 hai chiều
  const topicIds = new Set(topics.map((t) => t.id));
  for (const t of declared) {
    if (t.teacherCall !== t.id) errors.push(`topic ${t.id}: teacherCall "${t.teacherCall}" phải bằng id chủ đề (V-02)`);
    if (!(t.teacherCall! in calls)) errors.push(`topic ${t.id}: teacherCall "${t.teacherCall}" không có trong manifest.calls (V-02)`);
  }
  for (const id of Object.keys(calls)) {
    if (!topicIds.has(id)) errors.push(`teacher-call ${id}: manifest.calls có khoá không thuộc chủ đề nào (V-02)`);
    else if (!declared.some((t) => t.id === id && t.teacherCall === id)) errors.push(`teacher-call ${id}: chủ đề chưa khai báo teacherCall: "${id}" (V-02)`);
  }

  // V-15
  if (release && mode === 'stub') errors.push('build release không được dùng TEACHER_CALL_ASSETS=stub (V-15, FR-019)');

  // V-03 credit
  const credits = env.creditsText !== undefined ? env.creditsText
    : (fs.existsSync(path.join(videoRoot, 'CREDITS.md')) ? fs.readFileSync(path.join(videoRoot, 'CREDITS.md'), 'utf8') : null);
  if (credits === null || !/teacher-call/.test(credits)) errors.push('assets/video/CREDITS.md chưa có mục ghi công "teacher-call" (V-03)');

  const prev = env.previousVersions ?? previousVersionsFromGit();
  let probeMissing = false;
  let totalFullBytes = 0, totalFullMs = 0, fullCount = 0;
  const probeVideo = (who: string, abs: string, expectMs: number, c: TeacherCall, label: string) => {
    const p = probe(abs);
    if (!p) {
      if (!probeMissing) { warnings.push('không có ffprobe (hoặc đọc lỗi) — bỏ qua kiểm thời lượng/mã hoá video teacher-call (V-05)'); probeMissing = true; }
      return;
    }
    const tol = 100;
    if (Math.abs(p.durationMs - expectMs) > tol) errors.push(`${who}: ${label} dài ${p.durationMs} ms lệch manifest ${expectMs} ms quá ${tol} ms (V-05)`);
    if (p.videoCodec !== undefined && p.videoCodec !== 'h264') errors.push(`${who}: ${label} codec ${p.videoCodec} phải là h264 (V-05)`);
    if (p.pixFmt !== undefined && p.pixFmt !== 'yuv420p') errors.push(`${who}: ${label} pix_fmt ${p.pixFmt} phải là yuv420p (V-05)`);
    if (p.fps !== undefined && Math.abs(p.fps - 25) > 0.01) errors.push(`${who}: ${label} ${p.fps} fps phải là 25 (V-05)`);
    if (p.audioCodec === undefined) errors.push(`${who}: ${label} thiếu luồng audio (V-05)`);
    else if (p.audioCodec !== 'aac') errors.push(`${who}: ${label} audio ${p.audioCodec} phải là aac (V-05)`);
    if (p.width !== undefined && p.height !== undefined && (p.width !== c.width || p.height !== c.height))
      errors.push(`${who}: ${label} ${p.width}x${p.height} khác manifest ${c.width}x${c.height} (V-05, V-11)`);
  };

  for (const [id, c] of Object.entries(calls)) {
    const who = `teacher-call ${id}`;
    // V-05 (phần manifest), V-06/07/08/11, dọc 9:16, propCues
    for (const m of teacherCallRuleErrors(c)) errors.push(`${who}: ${m}`);
    warnings.push(...teacherCallWarnings(c).map((m) => `${who}: ${m}`));
    for (const [field, list] of [['propCues', c.propCues], ['stubPropCues', c.stubPropCues]] as const) {
      const checked = new Set<string>();
      for (const q of list) {
        if (checked.has(q.image)) continue;
        checked.add(q.image);
        if (!propImageExists(q.image)) errors.push(`${who}: ${field} ${q.id} thiếu ảnh "${q.image}"`);
      }
    }
    // V-14
    if (!validDate(c.generatedAt)) warnings.push(`${who}: generatedAt "${c.generatedAt}" không phải ngày hợp lệ (V-14)`);
    if (prev[id] !== undefined && c.version < prev[id]) warnings.push(`${who}: version ${c.version} giảm so với bản đã commit (${prev[id]}) (V-14)`);

    // V-04: stub luôn kiểm; full bắt buộc ở chế độ full/release
    const stubAbs = path.join(videoRoot, `${c.stubFile}.mp4`);
    const fullAbs = path.join(videoRoot, `${c.videoFile}.mp4`);
    const posterAbs = path.join(videoRoot, `${c.poster}.webp`);
    const hasStub = exists(stubAbs), hasFull = exists(fullAbs), hasPoster = exists(posterAbs);
    if (!hasStub) errors.push(`${who}: thiếu stub ${c.stubFile}.mp4 (V-04)`);
    if (!hasPoster) errors.push(`${who}: thiếu poster ${c.poster}.webp (V-04)`);
    if (!hasFull && (mode === 'full' || release)) errors.push(`${who}: thiếu video full ${c.videoFile}.mp4 ở build ${release ? 'release' : 'full'} (V-04, V-15)`);
    if (hasStub) probeVideo(who, stubAbs, c.stubDurationMs, c, 'stub');
    if (hasFull) {
      probeVideo(who, fullAbs, c.durationMs, c, 'video full');
      const bytes = sizeOf(fullAbs);
      totalFullBytes += bytes; totalFullMs += c.durationMs; fullCount++;
      const perMin = bytes / MB / (c.durationMs / 60000);
      if (perMin > MAX_MB_PER_MINUTE) (release ? errors : warnings).push(`${who}: ${perMin.toFixed(1)} MB/phút > ${MAX_MB_PER_MINUTE} (V-13)`);
    }
    // V-12 poster
    if (hasPoster) {
      const meta = env.posterSize
        ? await env.posterSize(posterAbs)
        : await sharp(posterAbs).metadata().then((m) => ({ width: m.width ?? 0, height: m.height ?? 0, format: m.format })).catch(() => null);
      if (!meta) errors.push(`${who}: không đọc được poster ${c.poster}.webp (V-12)`);
      else {
        if (meta.format !== undefined && meta.format !== 'webp') errors.push(`${who}: poster phải là WebP, hiện ${meta.format} (V-12)`);
        if (meta.width < 360 || meta.height < 640) errors.push(`${who}: poster ${meta.width}x${meta.height} < 360x640 (V-12)`);
        if (Math.abs(meta.width / meta.height - CALL_LIMITS.aspect) > CALL_LIMITS.aspectTolerance) errors.push(`${who}: poster ${meta.width}x${meta.height} không 9:16 (V-12)`);
      }
    }
  }
  // V-13 tổng
  if (fullCount > 0) {
    const totalMb = totalFullBytes / MB;
    const msg = `teacher-call: ${fullCount} video full tổng ${totalMb.toFixed(1)} MB, ${(totalFullMs / 60000).toFixed(1)} phút (V-13)`;
    if (totalMb > MAX_BASE_BUDGET_MB) (release ? errors : warnings).push(`${msg} vượt ngân sách ${MAX_BASE_BUDGET_MB} MB`);
    else warnings.push(`${msg} (báo cáo)`);
  }
}
