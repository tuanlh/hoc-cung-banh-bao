import { create } from 'zustand';
import { loadVersioned, storage } from '../storage';

/** Trạng thái xem cuộc gọi theo chủ đề (data-model.md). Khoá MMKV `teacherCallState`. */
export type CallOutcome = 'completed' | 'skipped' | 'aborted' | 'failed';

export interface CallRecord {
  topicId: string;
  lastOutcome: CallOutcome;
  completedCount: number;
  firstCompletedAt?: string;
  lastOpenedAt: string;
  manifestVersion: number;
}

export interface TeacherCallState {
  schemaVersion: 1;
  calls: Record<string, CallRecord>;
}

export const STATE_KEY = 'teacherCallState';
const OUTCOMES: readonly CallOutcome[] = ['completed', 'skipped', 'aborted', 'failed'];

export const emptyState = (): TeacherCallState => ({ schemaVersion: 1, calls: {} });

/** Bỏ bản ghi hỏng thay vì hỏng cả bảng. */
export function sanitizeState(s: TeacherCallState): TeacherCallState {
  const calls: Record<string, CallRecord> = {};
  const src = s && typeof s.calls === 'object' && s.calls ? s.calls : {};
  for (const [id, r] of Object.entries(src)) {
    if (!r || typeof r !== 'object') continue;
    if (!OUTCOMES.includes(r.lastOutcome)) continue;
    if (typeof r.lastOpenedAt !== 'string' || !Number.isFinite(r.completedCount) || r.completedCount < 0) continue;
    if (!Number.isFinite(r.manifestVersion)) continue;
    calls[id] = { ...r, topicId: id, completedCount: Math.floor(r.completedCount) };
  }
  return { schemaVersion: 1, calls };
}

interface StateStore extends TeacherCallState {
  /** Ghi kết quả một lần mời/xem. Chỉ `completed` tăng completedCount. */
  record(topicId: string, outcome: CallOutcome, manifestVersion: number, now?: Date): void;
  /** "Xoá tiến độ" của khu phụ huynh: về { calls: {} } (KHÔNG đụng teacherCallPrefs). */
  reset(): void;
}

export const useTeacherCallState = create<StateStore>((set, get) => {
  const persist = (calls: Record<string, CallRecord>) => {
    const next: TeacherCallState = { schemaVersion: 1, calls };
    storage.setJson(STATE_KEY, next);
    set(next);
  };
  return {
    ...sanitizeState(loadVersioned<TeacherCallState>(STATE_KEY, 1, emptyState)),
    record(topicId, outcome, manifestVersion, now = new Date()) {
      const prev = get().calls[topicId];
      const at = now.toISOString();
      const done = outcome === 'completed';
      const rec: CallRecord = {
        topicId,
        lastOutcome: outcome,
        completedCount: (prev?.completedCount ?? 0) + (done ? 1 : 0),
        lastOpenedAt: at,
        manifestVersion,
        ...(prev?.firstCompletedAt ? { firstCompletedAt: prev.firstCompletedAt } : done ? { firstCompletedAt: at } : {}),
      };
      persist({ ...get().calls, [topicId]: rec });
    },
    reset() { persist({}); },
  };
});
