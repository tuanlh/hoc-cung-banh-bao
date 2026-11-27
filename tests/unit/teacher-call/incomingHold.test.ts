import { renderHook, act } from '@testing-library/react-native';
import { INCOMING_TIMEOUT_MS } from '../../../src/core/teacher-call/callMachine';
import { useCallMachine } from '../../../src/features/teacher-call/hooks/useCallMachine';
import { CALL } from './machineHarness';

const orientation = { enterPortrait: async () => undefined, restoreLandscape: async () => undefined };

describe('useCallMachine holdIncoming (đang xin camera)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const opts = (holdIncoming: boolean) => ({ call: CALL, orientation, sessionEnding: false, holdIncoming, onDone: jest.fn() });

  it('giữ → quá 10 s vẫn ở incoming; thả → timeout tính lại', async () => {
    const h = await renderHook((p: boolean) => useCallMachine(opts(p)), { initialProps: true });
    await act(async () => { jest.advanceTimersByTime(INCOMING_TIMEOUT_MS + 1000); });
    expect(h.result.current.state.phase).toBe('incoming');
    await h.rerender(false);
    await act(async () => { jest.advanceTimersByTime(INCOMING_TIMEOUT_MS + 100); });
    expect(h.result.current.state.phase).not.toBe('incoming');
  });
});
