import { act } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { WRAP_UP_CAP_MS } from '../../../src/features/teacher-call/hooks/useCallMachine';
import { useTeacherCallState } from '../../../src/core/teacher-call/state';
import { CALL, flush, mount } from './machineHarness';

describe('đoạn tạm biệt cuối video (wrapUp)', () => {
  let appListener: ((s: string) => void) | undefined;
  beforeEach(() => {
    jest.useFakeTimers();
    useTeacherCallState.getState().reset();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => {
      appListener = cb;
      return { remove: () => undefined };
    }) as unknown as typeof AppState.addEventListener);
  });
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

  async function toWrapUp() {
    const h = await mount();
    await flush();
    await act(() => h.result.current.accept());
    await flush();
    expect(h.result.current.state.phase).toBe('playing');
    await act(() => h.result.current.onPosition(CALL.goodbyeAtMs));
    expect(h.result.current.state.phase).toBe('wrapUp');
    return h;
  }

  it('trình phát không báo hết: quá 15 s → màn kết thúc → khôi phục ngang → onDone(completed)', async () => {
    const h = await toWrapUp();
    await act(() => { jest.advanceTimersByTime(WRAP_UP_CAP_MS); });
    expect(h.result.current.state.phase).toBe('endScreen');
    await act(() => h.result.current.endScreenDone());
    await flush();
    expect(h.orientation.restoreLandscape).toHaveBeenCalled();
    expect(h.result.current.state.phase).toBe('ended');
    expect(h.done).toEqual(['completed']);
    expect(useTeacherCallState.getState().calls[CALL.topicId].lastOutcome).toBe('completed');
  });

  it('app ở nền giữa đoạn tạm biệt: không đếm trần nên không cắt; quay lại đếm từ đầu', async () => {
    const h = await toWrapUp();
    await act(() => { jest.advanceTimersByTime(5_000); });
    await act(() => appListener!('background'));
    await act(() => { jest.advanceTimersByTime(WRAP_UP_CAP_MS + 5_000); });
    expect(h.result.current.state.phase).toBe('wrapUp');
    await act(() => appListener!('active'));
    expect(h.result.current.state.phase).toBe('wrapUp');
    await act(() => { jest.advanceTimersByTime(WRAP_UP_CAP_MS - 1); });
    expect(h.result.current.state.phase).toBe('wrapUp');
    await act(() => { jest.advanceTimersByTime(1); });
    expect(h.result.current.state.phase).toBe('endScreen');
  });
});
