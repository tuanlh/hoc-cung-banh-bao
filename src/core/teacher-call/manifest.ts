import type { ImageSourcePropType } from 'react-native';
import {
  TeacherCallManifestSchema, teacherCallRuleErrors,
  type PropCue, type TeacherCallAssetMode, type TeacherCallManifest,
} from './schema';
import {
  teacherCallAssetMode, teacherCallManifest, teacherCallPosters, teacherCallVideos,
} from '../content/generated/teacherCallAssets.generated';

/** Cuộc gọi đã resolve theo cờ stub|full: phần còn lại của app không cần biết file nào. */
export interface ResolvedTeacherCall {
  topicId: string;
  /** Asset video (require() tĩnh, số của Metro). */
  source: number;
  durationMs: number;
  goodbyeAtMs: number;
  poster: ImageSourcePropType;
  aiGenerated: true;
  /** Đạo cụ Show-and-Tell đồng bộ theo vị trí phát của clip hiện tại (stub hoặc full). */
  propCues?: PropCue[];
}

/** Tìm cue đạo cụ đang hiển thị tại `positionMs` (`startMs <= positionMs < endMs`). */
export function activePropCue(cues: readonly PropCue[] | undefined, positionMs: number): PropCue | null {
  if (!cues || cues.length === 0 || !Number.isFinite(positionMs)) return null;
  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = cues[mid];
    if (positionMs < c.startMs) hi = mid - 1;
    else if (positionMs >= c.endMs) lo = mid + 1;
    else return c;
  }
  return null;
}

export interface TeacherCallSource {
  manifest: unknown;
  videos: Record<string, number>;
  posters: Record<string, number>;
  mode: TeacherCallAssetMode;
}

/**
 * Parse + resolve; schema/luật sai → coi mọi chủ đề là không có cuộc gọi, ghi log cục bộ, không crash
 * (lớp phòng thủ; validator đã chặn ở build). Thiếu asset của chủ đề → chủ đề đó không có cuộc gọi (FR-013).
 */
export function createTeacherCalls(src: TeacherCallSource, log: (msg: string) => void = console.warn) {
  const parsed = TeacherCallManifestSchema.safeParse(src.manifest);
  let manifest: TeacherCallManifest = { schemaVersion: 1, calls: {} };
  if (!parsed.success) log(`[teacher-call] manifest sai schema: ${parsed.error.issues[0]?.message ?? 'không rõ'}`);
  else {
    const bad = Object.entries(parsed.data.calls).flatMap(([id, c]) => teacherCallRuleErrors(c).map((m) => `${id}: ${m}`));
    if (bad.length) log(`[teacher-call] manifest vi phạm luật: ${bad[0]}`);
    else manifest = parsed.data;
  }
  const cache = new Map<string, ResolvedTeacherCall | null>();
  return {
    mode: src.mode,
    getCall(topicId: string): ResolvedTeacherCall | null {
      if (cache.has(topicId)) return cache.get(topicId)!;
      const c = Object.prototype.hasOwnProperty.call(manifest.calls, topicId) ? manifest.calls[topicId] : undefined;
      const source = src.videos[topicId];
      const poster = src.posters[topicId];
      const r: ResolvedTeacherCall | null = c && source !== undefined && poster !== undefined
        ? {
            topicId,
            source,
            durationMs: src.mode === 'full' ? c.durationMs : c.stubDurationMs,
            goodbyeAtMs: src.mode === 'full' ? c.goodbyeAtMs : c.stubGoodbyeAtMs,
            poster,
            aiGenerated: true,
            propCues: src.mode === 'full' ? c.propCues : c.stubPropCues,
          }
        : null;
      cache.set(topicId, r);
      return r;
    },
    /** Nguồn model/giấy phép duy nhất của các cuộc gọi (cho mục Giới thiệu của phụ huynh). */
    models(): { name: string; version: string; license: string }[] {
      const seen = new Map<string, { name: string; version: string; license: string }>();
      for (const c of Object.values(manifest.calls)) {
        const { name, version, license } = c.model;
        seen.set(`${name}|${version}|${license}`, { name, version, license });
      }
      return [...seen.values()];
    },
    topicIds(): string[] {
      return Object.keys(manifest.calls).filter((id) => this.getCall(id) !== null);
    },
  };
}

const calls = createTeacherCalls({
  manifest: teacherCallManifest, videos: teacherCallVideos, posters: teacherCallPosters, mode: teacherCallAssetMode,
});

export const getCall = (topicId: string): ResolvedTeacherCall | null => calls.getCall(topicId);
export const teacherCallTopicIds = (): string[] => calls.topicIds();
export const teacherCallModels = (): { name: string; version: string; license: string }[] => calls.models();
export const currentTeacherCallMode = (): TeacherCallAssetMode => calls.mode;
