import { AppState } from 'react-native';
import { act } from '@testing-library/react-native';
import { backgroundDecision } from '../../../src/features/teacher-call/hooks/useCallMachine';
import { useTeacherCallState } from '../../../src/core/teacher-call/state';
import { flush, mount } from './machineHarness';

describe('vòng đời cuộc gọi', () => {
  let handler: ((s: string) => void) | undefined;
  let now = 1_000_000;
  beforeEach(() => {
    jest.useFakeTimers();
    useTeacherCallState.getState().reset();
    handler = undefined;
    now = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => {
      handler = cb;
      return { remove: jest.fn() };
    }) as never);
  });
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

  it('backgroundDecision: ≤30s tiếp tục, >30s huỷ', () => {
    expect(backgroundDecision(30_000)).toBe('resume');
    expect(backgroundDecision(30_001)).toBe('abort');
  });

  async function playing() {
    const h = await mount();
    await flush();
    await act(() => h.result.current.accept());
    await flush();
    return h;
  }

  it('vào nền → tạm dừng; về ≤30s → tiếp tục + áp lại immersive', async () => {
    const h = await playing();
    await act(() => handler!('background'));
    expect(h.result.current.paused).toBe(true);
    now += 10_000;
    await act(() => handler!('active'));
    expect(h.result.current.paused).toBe(false);
    expect(h.result.current.state.phase).toBe('playing');
    expect(h.orientation.reapplyImmersive).toHaveBeenCalled();
  });

  it('nền >30s → xoay ngang, ended(aborted), không qua màn kết thúc', async () => {
    const h = await playing();
    await act(() => handler!('background'));
    now += 31_000;
    await act(() => handler!('active'));
    await flush();
    expect(h.orientation.restoreLandscape).toHaveBeenCalled();
    expect(h.result.current.state).toMatchObject({ phase: 'ended', outcome: 'aborted' });
    expect(h.done).toEqual(['aborted']);
  });

  it('bảng kiểm: mọi đường rời màn gọi đều gọi restoreLandscape', async () => {
    // hết video
    let h = await playing();
    await act(() => h.result.current.videoEnded());
    await act(() => h.result.current.endScreenDone());
    await flush();
    expect(h.orientation.restoreLandscape).toHaveBeenCalled();
    // bấm kết thúc
    h = await playing();
    await act(() => h.result.current.endTap());
    await act(() => h.result.current.endScreenDone());
    await flush();
    expect(h.orientation.restoreLandscape).toHaveBeenCalled();
    // lỗi
    h = await playing();
    await act(() => h.result.current.videoError());
    await flush();
    expect(h.orientation.restoreLandscape).toHaveBeenCalled();
    // unmount giữa chừng
    h = await playing();
    await h.unmount();
    expect(h.orientation.restoreLandscape).toHaveBeenCalled();
  });
});
