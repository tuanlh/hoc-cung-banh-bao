export const QA_SCREENS = ['lobby', 'lesson', 'game', 'review', 'transition', 'celebration', 'rest', 'gallery', 'teacher-call', 'topic', 'album'] as const;
export type QaScreen = (typeof QA_SCREENS)[number];
export const QA_PROGRESS = ['empty', 'mid', 'all-done', 'trophy-3', 'review-done'] as const;
export type QaProgress = (typeof QA_PROGRESS)[number];

export interface QaLaunch {
  screen: QaScreen;
  lesson?: string;
  game?: string;
  round: number;
  seed?: number;
  progress?: QaProgress;
  anim: 'off' | 'fast' | 'real';
  time: number;
  hints: 'on' | 'off';
  /** limit=off: tắt đếm giờ chơi (mở khoá phiên cũ). Mặc định 'on'. */
  limit: 'on' | 'off';
  tutorial?: 'skip';
  scenario?: string;
  /** teacher-call: id chủ đề của cuộc gọi. */
  topic?: string;
  /** teacher-call: giả lập đồng ý/tắt camera (prefs). */
  camera?: 'on' | 'off';
  /** teacher-call: chỉ cho phép 'stub' (asset giả); giá trị khác bị bỏ. */
  assets?: 'stub';
  /** report=1: app in toạ độ vùng chạm ra logcat cho bộ chạy QA nhanh. */
  report?: boolean;
  /** persist=1: cho phép ghi tiến độ fixture xuống bộ nhớ thật. */
  persist: boolean;
}

function parseQuery(q: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of q.split('&')) {
    if (!part) continue;
    const i = part.indexOf('=');
    const dec = (s: string) => {
      try {
        return decodeURIComponent(s.replace(/\+/g, ' '));
      } catch {
        return s;
      }
    };
    out[dec(i < 0 ? part : part.slice(0, i))] = i < 0 ? '' : dec(part.slice(i + 1));
  }
  return out;
}

const oneOf = <T extends string>(list: readonly T[], v: string | undefined): T | undefined => (list as readonly string[]).includes(v ?? '') ? (v as T) : undefined;
const toInt = (v: string | undefined): number | undefined => (v !== undefined && /^-?\d+$/.test(v) ? Number(v) : undefined);

/** Phân tích `banhbao://qa?...`; trả null nếu không phải deep link QA. Giá trị sai bị bỏ qua (dùng mặc định). */
export function parseQaUrl(url: string | null | undefined): QaLaunch | null {
  if (!url) return null;
  const m = url.match(/^banhbao:\/\/qa(?:\/)?(?:\?([^#]*))?(?:#.*)?$/i);
  if (!m) return null;
  const q = parseQuery(m[1] ?? '');
  const lesson = q.lesson || undefined;
  const game = q.game || undefined;
  const timeNum = q.time !== undefined ? Number(q.time) : NaN;
  const round = toInt(q.round);
  const screen = oneOf(QA_SCREENS, q.screen) ?? (lesson || game ? 'lesson' : q.screen === undefined ? 'gallery' : 'lobby');
  return {
    screen,
    lesson,
    game,
    round: round !== undefined && round >= 0 ? round : 0,
    seed: toInt(q.seed),
    progress: oneOf(QA_PROGRESS, q.progress),
    anim: oneOf(['off', 'fast', 'real'] as const, q.anim) ?? 'off',
    time: Number.isFinite(timeNum) && timeNum > 0 ? Math.min(timeNum, 100) : 1,
    hints: q.hints === 'off' ? 'off' : 'on',
    limit: q.limit === 'off' ? 'off' : 'on',
    tutorial: q.tutorial === 'skip' ? 'skip' : undefined,
    scenario: q.scenario || undefined,
    topic: q.topic || undefined,
    camera: oneOf(['on', 'off'] as const, q.camera),
    assets: oneOf(['stub'] as const, q.assets),
    persist: q.persist === '1',
    ...(q.report === '1' ? { report: true } : null),
  };
}

/** testID ngữ nghĩa theo thứ tự lựa chọn: đúng -> `target-correct`, sai -> `target-wrong-1`, `-2`... */
export function qaTargetIds(correctFlags: boolean[]): string[] {
  let wrong = 0;
  return correctFlags.map((ok) => (ok ? 'target-correct' : `target-wrong-${++wrong}`));
}
