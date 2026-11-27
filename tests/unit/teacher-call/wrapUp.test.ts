import { act } from '@testing-library/react-native';
import { WRAP_UP_CAP_MS } from '../../../src/features/teacher-call/hooks/useCallMachine';
import { useTeacherCallState } from '../../../src/core/teacher-call/state';
import { CALL, flush, mount } from './machineHarness';

describe('giờ chơi trong cuộc gọi (wrapUp)', () => {
  beforeEach(() => { jest.useFakeTimers(); useTeacherCallState.getState().reset(); });
  afterEach(() => jest.useRealTimers());

  async function toPlaying() {
    const h = await mount();
    await flush();
    await act(() => h.result.current.accept());
    await flush();
    expect(h.result.current.state.phase).toBe('playing');
    return h;
  }

  it('Session ending giữa cuộc gọi → wrapUp, tua tới goodbyeAtMs', async () => {
    const h = await toPlaying();
    await act(() => h.result.current.onPosition(10_000));
    await h.rerender({ ending: true });
    expect(h.result.current.state.phase).toBe('wrapUp');
    expect(h.result.current.seek?.toMs).toBe(CALL.goodbyeAtMs);
  });

  it('đã qua goodbyeAtMs thì không tua', async () => {
    const h = await toPlaying();
    await act(() => h.result.current.onPosition(CALL.goodbyeAtMs + 1000));
    await h.rerender({ ending: true });
    expect(h.result.current.state.phase).toBe('wrapUp');
    expect(h.result.current.seek).toBeUndefined();
  });

  it('wrapUp quá 15 s → màn kết thúc → khôi phục ngang → onDone(completed)', async () => {
    const h = await toPlaying();
    await h.rerender({ ending: true });
    await act(() => { jest.advanceTimersByTime(WRAP_UP_CAP_MS); });
    expect(h.result.current.state.phase).toBe('endScreen');
    await act(() => h.result.current.endScreenDone());
    await flush();
    expect(h.orientation.restoreLandscape).toHaveBeenCalled();
    expect(h.result.current.state.phase).toBe('ended');
    expect(h.done).toEqual(['completed']);
    expect(useTeacherCallState.getState().calls[CALL.topicId].lastOutcome).toBe('completed');
  });
});
