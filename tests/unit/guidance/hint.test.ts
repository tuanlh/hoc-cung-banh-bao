import { HintMachine, type HintLevel } from '../../../src/core/guidance/useHintController';

describe('HintMachine', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const make = () => {
    const levels: HintLevel[] = [];
    const m = new HintMachine((l) => levels.push(l));
    return { m, levels };
  };

  it('không tương tác: prompt 5s, point 8s, sau đó im hẳn (không gọi hỏi, không tự làm hộ)', () => {
    const { levels } = make();
    jest.advanceTimersByTime(4999);
    expect(levels).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(levels).toEqual(['prompt']);
    jest.advanceTimersByTime(3000);
    expect(levels).toEqual(['prompt', 'point']);
    jest.advanceTimersByTime(10 * 60_000);
    expect(levels).toEqual(['prompt', 'point']);
  });

  it('tương tác reset đồng hồ', () => {
    const { m, levels } = make();
    jest.advanceTimersByTime(4000);
    m.reportInteraction();
    jest.advanceTimersByTime(4000);
    expect(levels).toEqual([]);
    jest.advanceTimersByTime(1000);
    expect(levels).toEqual(['prompt']);
  });

  it('sai 1 lần: flash; sai 2 lần liên tiếp: point', () => {
    const { m, levels } = make();
    m.reportWrong();
    expect(levels).toEqual(['flash']);
    m.reportWrong();
    expect(levels).toEqual(['flash', 'flash', 'point']);
  });

  it('reset (lượt mới) xoá đếm sai', () => {
    const { m, levels } = make();
    m.reportWrong();
    m.reset();
    m.reportWrong();
    expect(levels.filter((l) => l === 'point')).toHaveLength(0);
  });

  it('tạm dừng khi ở nền: không bắn gợi ý; resume đếm lại từ 0', () => {
    const { m, levels } = make();
    m.pause();
    jest.advanceTimersByTime(30000);
    expect(levels).toEqual([]);
    m.resume();
    jest.advanceTimersByTime(4999);
    expect(levels).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(levels).toEqual(['prompt']);
  });

  it('dispose dừng hẳn', () => {
    const { m, levels } = make();
    m.dispose();
    jest.advanceTimersByTime(70000);
    expect(levels).toEqual([]);
  });
});
