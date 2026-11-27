import { act } from '@testing-library/react-native';
import { createTeacherCalls } from '../../../src/core/teacher-call/manifest';
import { useTeacherCallState } from '../../../src/core/teacher-call/state';
import { CALL, flush, mkOrientation, mount } from './machineHarness';

const manifest = {
  schemaVersion: 1,
  calls: {
    hello: { file: 'hello.mp4', width: 528, height: 960, orientation: 'portrait', durationMs: 180_000, goodbyeAtMs: 170_000, stubDurationMs: 10_000, stubGoodbyeAtMs: 8_000 },
  },
};

describe('fallback video/xoay', () => {
  beforeEach(() => { jest.useFakeTimers(); useTeacherCallState.getState().reset(); });
  afterEach(() => jest.useRealTimers());

  it('thiếu file video/poster → không có cuộc gọi cho chủ đề (ô gọi cô ẩn)', () => {
    const log = jest.fn();
    const calls = createTeacherCalls({ manifest, videos: {}, posters: { hello: 1 }, mode: 'stub' }, log);
    expect(calls.getCall('hello')).toBeNull();
    expect(calls.topicIds()).toEqual([]);
  });

  it('lỗi player khi đang phát → rotatingOut → ended(failed), xoay lại ngang, không crash', async () => {
    const h = await mount();
    await flush();
    await act(() => h.result.current.accept());
    await flush();
    await act(() => h.result.current.videoError());
    await flush();
    expect(h.orientation.restoreLandscape).toHaveBeenCalled();
    expect(h.result.current.state).toMatchObject({ phase: 'ended', outcome: 'failed' });
    expect(h.done).toEqual(['failed']);
    expect(useTeacherCallState.getState().calls[CALL.topicId].lastOutcome).toBe('failed');
  });

  it('enterPortrait reject → ended(failed), không treo', async () => {
    const o = mkOrientation({ enterPortrait: jest.fn(async () => { throw new Error('rot'); }) });
    const h = await mount(o);
    await flush();
    await act(() => h.result.current.accept());
    await flush();
    await flush();
    expect(h.result.current.state.phase).toBe('ended');
    expect(h.done).toEqual(['failed']);
  });

  it('restoreLandscape reject vẫn kết thúc', async () => {
    const o = mkOrientation({ restoreLandscape: jest.fn(async () => { throw new Error('x'); }) });
    const h = await mount(o);
    await flush();
    await act(() => h.result.current.accept());
    await flush();
    await act(() => h.result.current.videoError());
    await flush();
    await flush();
    expect(h.done).toEqual(['failed']);
  });
});
