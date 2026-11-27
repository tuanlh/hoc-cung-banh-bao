import { Linking } from 'react-native';
import { content } from '../../core/content';
import { parseQaUrl, setQaReport, setQaRuntime, type QaLaunch } from '../../core/qa';
import { qaRuntime } from '../../core/qa/runtime';
import { getSessionTimer } from '../../core/session-timer';
import { setSeed } from '../../core/random';
import { installAnimPatch } from './animPatch';
import { applyProgressFixture, applyTeacherCallFixture } from './fixtures';

/** Đích sau khi phân tích deep link. */
export type QaTarget =
  | { kind: 'route'; name: 'Lobby' | 'Game' | 'Celebration'; params?: { lessonId: string } }
  | { kind: 'route'; name: 'TeacherCall' | 'Topic'; params: { topicId: string } }
  | { kind: 'route'; name: 'Album'; params?: undefined }
  | { kind: 'gallery' }
  | { kind: 'rest' }
  | { kind: 'transition' }
  | { kind: 'unsupported'; reason: string };

export interface QaLaunchState {
  launch: QaLaunch;
  target: QaTarget;
}

export function firstLessonOfGame(game: string): string | undefined {
  return content.orderedLessonIds().find((id) => content.lesson(id).games.some((g) => g.gameType === game));
}

export function resolveTarget(l: QaLaunch): QaTarget {
  const lessonId = l.lesson ?? (l.game ? firstLessonOfGame(l.game) : undefined);
  switch (l.screen) {
    case 'lobby':
      return { kind: 'route', name: 'Lobby' };
    case 'gallery':
      return { kind: 'gallery' };
    case 'rest':
      return { kind: 'rest' };
    case 'transition':
      return { kind: 'transition' };
    case 'album':
      return { kind: 'route', name: 'Album' };
    case 'topic': {
      const topic = content.topics().find((t) => t.id === l.topic) ?? (l.topic ? undefined : content.topics()[0]);
      return topic ? { kind: 'route', name: 'Topic', params: { topicId: topic.id } } : { kind: 'unsupported', reason: `Chủ đề "${l.topic}": không tồn tại` };
    }
    case 'teacher-call': {
      const topicId = l.topic ?? content.orderedLessonIds().map((id) => content.lesson(id).topicId)[0];
      return topicId ? { kind: 'route', name: 'TeacherCall', params: { topicId } } : { kind: 'unsupported', reason: 'Thiếu tham số topic' };
    }
    case 'review':
      return { kind: 'unsupported', reason: 'Màn review: chưa hỗ trợ' };
    default: {
      // lesson | game | celebration
      if (!lessonId) return { kind: 'unsupported', reason: l.game ? `Game "${l.game}": chưa hỗ trợ` : 'Thiếu tham số lesson/game' };
      if (!content.orderedLessonIds().includes(lessonId)) return { kind: 'unsupported', reason: `Bài "${lessonId}": không tồn tại` };
      return { kind: 'route', name: l.screen === 'celebration' ? 'Celebration' : 'Game', params: { lessonId } };
    }
  }
}

/** Áp cấu hình QA (seed, thời gian, animation, tiến độ) rồi trả đích điều hướng. */
export function applyLaunch(launch: QaLaunch): QaLaunchState {
  if (launch.seed !== undefined) setSeed(launch.seed);
  setQaRuntime({ anim: launch.anim, time: launch.time, hints: launch.hints, round: launch.round, game: launch.game, limit: launch.limit });
  // limit=off: bỏ phiên cũ (đã khoá/ending còn sót trong MMKV) để QA không phải pm clear. setQaRuntime là no-op ở bản phát hành.
  if (qaRuntime.limit === 'off') getSessionTimer().newSession();
  installAnimPatch();
  setQaReport(!!launch.report);
  applyProgressFixture(launch);
  applyTeacherCallFixture(launch);
  return { launch, target: resolveTarget(launch) };
}

/** Đọc URL khởi động; trả null nếu không phải `banhbao://qa`. */
export async function loadQaLaunch(): Promise<QaLaunchState | null> {
  const launch = parseQaUrl(await Linking.getInitialURL());
  return launch ? applyLaunch(launch) : null;
}
