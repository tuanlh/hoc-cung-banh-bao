import { content } from '../../../core/content';
import type { QaLaunch } from '../../../core/qa';
import { useProgress } from '../../../core/progress';
import { storage } from '../../../core/storage';
import { buildProgressFixture, type LessonRef } from './progress';

export { buildProgressFixture } from './progress';
export { applyTeacherCallFixture, BAD_MANIFESTS } from './teacherCall';

export function lessonRefs(): LessonRef[] {
  return content.orderedLessonIds().map((id) => {
    const l = content.lesson(id) as unknown as { topicId: string; gameType: string; reward?: string };
    return { id, topicId: l.topicId, gameType: l.gameType, reward: l.reward };
  });
}

let guarded = false;
/** Chặn ghi khoá 'progress' xuống MMKV thật (trừ persist=1): fixture chỉ sống trong bộ nhớ của phiên này. */
function guardProgressWrites(): void {
  if (guarded) return;
  guarded = true;
  const orig = storage.setJson.bind(storage);
  (storage as { setJson: typeof storage.setJson }).setJson = ((key: string, value: unknown) => {
    if (key === 'progress') return;
    return orig(key, value);
  }) as typeof storage.setJson;
}

/** Nạp fixture tiến độ (và tutorial=skip) vào store. Không persist trừ khi launch.persist. */
export function applyProgressFixture(launch: QaLaunch): void {
  if (!launch.progress && launch.tutorial !== 'skip') return;
  const refs = lessonRefs();
  const base = launch.progress ? buildProgressFixture(launch.progress, refs, undefined, launch.topic) : undefined;
  if (!launch.persist) guardProgressWrites();
  const cur = useProgress.getState();
  const seen = launch.tutorial === 'skip' ? Array.from(new Set(refs.map((r) => r.gameType))) : base ? [] : cur.seenTutorials;
  useProgress.setState({
    ...(base ? { lessons: base.lessons, stickers: base.stickers, dailyMinutes: base.dailyMinutes } : {}),
    seenTutorials: seen,
  } as never);
  if (launch.persist) {
    const s = useProgress.getState();
    storage.setJson('progress', { schemaVersion: 2, lessons: s.lessons, stickers: s.stickers, seenTutorials: s.seenTutorials, dailyMinutes: s.dailyMinutes });
  }
}
