jest.mock('../../../src/core/content', () => ({
  content: {
    lesson: jest.fn(() => ({ id: 'l1', reward: 's1', estimatedMinutes: 1 })),
    orderedLessonIds: () => ['l1', 'l2'],
  },
}));

import {
  MASTERED_STREAK,
  applyItemOutcome,
  hasMasteryData,
  isItemMastered,
  needsReview,
  needsScaffold,
  prioritizeItemsForReview,
  reviewPriorityScore,
  selectSmartItems,
  useProgress,
  type ItemMastery,
} from '../../../src/core/progress';
import { makeMigrateV1 } from '../../../src/core/progress/migration';
import { storage } from '../../../src/core/storage';

beforeEach(() => {
  useProgress.getState().reset();
});

describe('mastery helpers', () => {
  it('applyItemOutcome cập nhật exposures, firstTryCorrect, wrongCount, streak và lastSeenAt', () => {
    const t1 = '2026-11-26T01:00:00.000Z';
    const t2 = '2026-11-26T02:00:00.000Z';
    const t3 = '2026-11-26T03:00:00.000Z';

    const m1 = applyItemOutcome(undefined, false, t1);
    expect(m1).toEqual({ exposures: 1, firstTryCorrect: 0, wrongCount: 1, streak: 0, lastSeenAt: t1 });
    expect(needsReview(m1)).toBe(true);
    expect(needsScaffold(m1)).toBe(true);
    expect(isItemMastered(m1)).toBe(false);

    const m2 = applyItemOutcome(m1, true, t2);
    expect(m2).toEqual({ exposures: 2, firstTryCorrect: 1, wrongCount: 1, streak: 1, lastSeenAt: t2 });
    expect(needsReview(m2)).toBe(true);
    expect(isItemMastered(m2)).toBe(false);

    const m3 = applyItemOutcome(m2, true, t3);
    expect(m3).toEqual({ exposures: 3, firstTryCorrect: 2, wrongCount: 1, streak: MASTERED_STREAK, lastSeenAt: t3 });
    expect(isItemMastered(m3)).toBe(true);
    expect(needsReview(m3)).toBe(false);
    expect(needsScaffold(m3)).toBe(false);

    // Sai lại -> reset streak về 0 và cần ôn lại
    const m4 = applyItemOutcome(m3, false, t3);
    expect(m4.streak).toBe(0);
    expect(m4.wrongCount).toBe(2);
    expect(needsReview(m4)).toBe(true);
  });

  it('hasMasteryData kiểm tra kho rỗng vs có dữ liệu', () => {
    expect(hasMasteryData(undefined)).toBe(false);
    expect(hasMasteryData({})).toBe(false);
    expect(hasMasteryData({ dog: { exposures: 0, firstTryCorrect: 0, wrongCount: 0, streak: 0, lastSeenAt: '' } })).toBe(false);
    expect(hasMasteryData({ dog: { exposures: 1, firstTryCorrect: 1, wrongCount: 0, streak: 1, lastSeenAt: '2026-11-26T00:00:00Z' } })).toBe(true);
  });

  it('prioritizeItemsForReview & selectSmartItems ưu tiên từ sai -> chưa gặp -> đang học -> lâu chưa ôn -> mới vững', () => {
    const nowMs = Date.parse('2026-11-26T12:00:00.000Z');
    const items = [
      { id: 'mastered-recent' },
      { id: 'mastered-stale' },
      { id: 'learning' },
      { id: 'unseen' },
      { id: 'missed-once' },
      { id: 'missed-often' },
    ];
    const mastery: Record<string, ItemMastery> = {
      'mastered-recent': { exposures: 3, firstTryCorrect: 3, wrongCount: 0, streak: 3, lastSeenAt: '2026-11-26T11:50:00.000Z' },
      'mastered-stale': { exposures: 3, firstTryCorrect: 3, wrongCount: 0, streak: 3, lastSeenAt: '2026-11-20T12:00:00.000Z' },
      learning: { exposures: 1, firstTryCorrect: 1, wrongCount: 0, streak: 1, lastSeenAt: '2026-11-26T10:00:00.000Z' },
      'missed-once': { exposures: 2, firstTryCorrect: 1, wrongCount: 1, streak: 0, lastSeenAt: '2026-11-26T11:00:00.000Z' },
      'missed-often': { exposures: 4, firstTryCorrect: 1, wrongCount: 3, streak: 0, lastSeenAt: '2026-11-26T11:00:00.000Z' },
    };

    expect(reviewPriorityScore(mastery['missed-often'], nowMs)).toBeGreaterThan(reviewPriorityScore(mastery['missed-once'], nowMs));
    expect(reviewPriorityScore(mastery['missed-once'], nowMs)).toBeGreaterThan(reviewPriorityScore(undefined, nowMs));
    expect(reviewPriorityScore(undefined, nowMs)).toBeGreaterThan(reviewPriorityScore(mastery.learning, nowMs));
    expect(reviewPriorityScore(mastery.learning, nowMs)).toBeGreaterThan(reviewPriorityScore(mastery['mastered-stale'], nowMs));
    expect(reviewPriorityScore(mastery['mastered-stale'], nowMs)).toBeGreaterThan(reviewPriorityScore(mastery['mastered-recent'], nowMs));

    const ordered = prioritizeItemsForReview(items, mastery, { nowMs, rnd: () => 0 });
    expect(ordered.map((x) => x.id)).toEqual([
      'missed-often',
      'missed-once',
      'unseen',
      'learning',
      'mastered-stale',
      'mastered-recent',
    ]);

    expect(selectSmartItems(items, mastery, 3, { nowMs, rnd: () => 0 }).map((x) => x.id)).toEqual([
      'missed-often',
      'missed-once',
      'unseen',
    ]);
    expect(selectSmartItems(items, mastery, 0)).toEqual([]);
  });
});

describe('useProgress itemMastery persistence & compatibility', () => {
  it('recordItemOutcome ghi MMKV đồng bộ và reset() xoá sạch', () => {
    useProgress.getState().recordItemOutcome('cat', false, '2026-11-26T00:00:00Z');
    useProgress.getState().recordItemOutcome('cat', true, '2026-11-26T00:05:00Z');
    const saved = storage.getJson<{ itemMastery: Record<string, ItemMastery> }>('progress');
    expect(saved?.itemMastery.cat).toEqual({
      exposures: 2,
      firstTryCorrect: 1,
      wrongCount: 1,
      streak: 1,
      lastSeenAt: '2026-11-26T00:05:00Z',
    });

    useProgress.getState().reset();
    expect(useProgress.getState().itemMastery).toEqual({});
    expect(storage.getJson<{ itemMastery: Record<string, ItemMastery> }>('progress')?.itemMastery).toEqual({});
  });

  it('tương thích dữ liệu MMKV cũ thiếu itemMastery khi khởi tạo module', () => {
    storage.setJson('progress', {
      schemaVersion: 2,
      lessons: {},
      stickers: ['s0'],
      seenTutorials: [],
      dailyMinutes: {},
    });
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require('../../../src/core/progress');
      expect(mod.useProgress.getState().stickers).toEqual(['s0']);
      expect(mod.useProgress.getState().itemMastery).toEqual({});
    });
  });

  it('migrate v1 -> v2 khởi tạo itemMastery rỗng', () => {
    const migrate = makeMigrateV1((id) => id === 'l1');
    const out = migrate({ schemaVersion: 1, lessons: {} });
    expect(out.itemMastery).toEqual({});
  });
});
