jest.mock('../../../src/core/content', () => ({
  content: { lesson: jest.fn(), orderedLessonIds: () => ['l1', 'l2', 'l3'] },
}));
import { makeMigrateV1 } from '../../../src/core/progress/migration';
import { loadVersioned, storage } from '../../../src/core/storage';

const v1 = () => ({
  schemaVersion: 1,
  lessons: {
    l1: { completedCount: 2, lastPlayedAt: '2026-02-01T00:00:00Z', firstCompletedAt: '2026-01-01T00:00:00Z' },
    l2: { completedCount: 0, lastPlayedAt: '2026-01-05T00:00:00Z' },
    gone: { completedCount: 1, lastPlayedAt: '2026-01-06T00:00:00Z', firstCompletedAt: '2026-01-06T00:00:00Z' },
  },
  stickers: ['s1'],
  seenTutorials: ['count'],
  dailyMinutes: { '2026-01-01': 5 },
});

describe('migrateV1', () => {
  const migrate = makeMigrateV1((id) => ['l1', 'l2', 'l3'].includes(id));

  it('completedCount > 0 -> record v2 chuẩn; =0 và id không tồn tại bị bỏ', () => {
    const out = migrate(v1()) as { lessons: Record<string, unknown> };
    expect(out.lessons).toEqual({
      l1: {
        lessonId: 'l1', gamesDone: [true, false, false], bestStars: 1, updatedAt: '2026-02-01T00:00:00Z',
        completedCount: 2, firstCompletedAt: '2026-01-01T00:00:00Z',
      },
    });
  });
  it('giữ stickers/seenTutorials/dailyMinutes', () => {
    expect(migrate(v1())).toMatchObject({ stickers: ['s1'], seenTutorials: ['count'], dailyMinutes: { '2026-01-01': 5 } });
  });
  it('qua loadVersioned từ MMKV: lên schemaVersion 2, không mất dữ liệu', () => {
    storage.setJson('progress', v1());
    const r = loadVersioned<{ schemaVersion: number; lessons: Record<string, { bestStars: number }>; stickers: string[] }>(
      'progress', 2, () => ({ schemaVersion: 2, lessons: {}, stickers: [] }), { 1: migrate },
    );
    expect(r.schemaVersion).toBe(2);
    expect(Object.keys(r.lessons)).toEqual(['l1']);
    expect(r.lessons.l1.bestStars).toBe(1);
    expect(r.stickers).toEqual(['s1']);
  });
});
