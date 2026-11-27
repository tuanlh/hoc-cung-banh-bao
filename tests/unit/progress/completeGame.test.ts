jest.mock('../../../src/core/content', () => ({
  content: {
    lesson: (id: string) => ({ id, reward: id === 'l3' ? 'sticker-a' : `sticker-${id}`, estimatedMinutes: id === 'l2' ? 6 : undefined }),
  },
}));
import { useProgress } from '../../../src/core/progress';

beforeEach(() => useProgress.getState().reset());

describe('completeLesson', () => {
  it('tăng completedCount và trao sticker lần đầu', () => {
    const r = useProgress.getState().completeLesson('l1');
    expect(r.newSticker).toBe('sticker-l1');
    expect(useProgress.getState().lessons.l1.completedCount).toBe(1);
    useProgress.getState().completeLesson('l1');
    expect(useProgress.getState().lessons.l1.completedCount).toBe(2);
  });
  it('sticker không trùng', () => {
    useProgress.getState().completeLesson('l1');
    const r = useProgress.getState().completeLesson('l1');
    expect(r.newSticker).toBeUndefined();
    expect(useProgress.getState().stickers).toEqual(['sticker-l1']);
  });
  it('lưu bền vào storage', () => {
    useProgress.getState().completeLesson('l1');
    const { storage } = jest.requireActual('../../../src/core/storage');
    expect(storage.getJson('progress').lessons.l1.completedCount).toBe(1);
  });
});

describe('dailyMinutes', () => {
  const today = () => new Date().toISOString().slice(0, 10);
  it('cộng theo từng game xong (estimatedSeconds / 60)', () => {
    useProgress.getState().completeGame('l1', 0, { estimatedSeconds: 90 });
    useProgress.getState().completeGame('l1', 1, { estimatedSeconds: 30 });
    expect(useProgress.getState().dailyMinutes[today()]).toBeCloseTo(2);
  });
  it('không có estimatedSeconds: estimatedMinutes chia đều 3 game', () => {
    useProgress.getState().completeGame('l2', 0);
    expect(useProgress.getState().dailyMinutes[today()]).toBeCloseTo(2);
    useProgress.getState().completeGame('l2', 1);
    useProgress.getState().completeGame('l2', 2);
    expect(useProgress.getState().dailyMinutes[today()]).toBeCloseTo(6);
  });
});

describe('completeGame (v2)', () => {
  const st = () => useProgress.getState();
  const stored = () => jest.requireActual('../../../src/core/storage').storage.getJson('progress');

  it('đánh dấu từng game, bestStars tăng, chỉ trao sticker khi đủ 3', () => {
    expect(st().completeGame('l1', 0)).toMatchObject({ stars: 1, lessonDone: false, newSticker: undefined });
    expect(st().completeGame('l1', 1).stars).toBe(2);
    expect(st().lessons.l1.completedCount).toBe(0);
    const r = st().completeGame('l1', 2);
    expect(r).toMatchObject({ stars: 3, lessonDone: true, newSticker: 'sticker-l1' });
    expect(st().lessons.l1).toMatchObject({ gamesDone: [true, true, true], bestStars: 3, completedCount: 1 });
    expect(st().lessons.l1.firstCompletedAt).toBeDefined();
  });
  it('ghi MMKV đồng bộ ngay', () => {
    st().completeGame('l1', 1);
    expect(stored().lessons.l1.gamesDone).toEqual([false, true, false]);
  });
  it('nextGameIndex chỉ đọc; xong hết => 0', () => {
    expect(st().nextGameIndex('l1')).toBe(0);
    st().completeGame('l1', 0);
    const before = JSON.stringify(stored());
    expect(st().nextGameIndex('l1')).toBe(1);
    expect(JSON.stringify(stored())).toBe(before);
    st().completeGame('l1', 1); st().completeGame('l1', 2);
    expect(st().nextGameIndex('l1')).toBe(0);
  });
  it('resetRun giữ bestStars/completedCount; bestStars không giảm', () => {
    [0, 1, 2].forEach((i) => st().completeGame('l1', i as 0 | 1 | 2));
    st().resetRun('l1');
    expect(st().lessons.l1).toMatchObject({ gamesDone: [false, false, false], bestStars: 3, completedCount: 1 });
    st().completeGame('l1', 0);
    expect(st().lessons.l1.bestStars).toBe(3);
    ['0', '1', '2'].forEach((i) => st().completeGame('l1', Number(i) as 0 | 1 | 2));
    expect(st().lessons.l1.completedCount).toBe(2);
  });
});
