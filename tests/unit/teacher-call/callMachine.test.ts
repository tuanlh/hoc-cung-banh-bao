import { callReducer, initialCallState, type CallEvent, type CallMachineState } from '../../../src/core/teacher-call/callMachine';

const run = (evs: CallEvent['type'][], from: CallMachineState = initialCallState) =>
  evs.reduce((s, type) => callReducer(s, { type } as CallEvent), from);

describe('callMachine', () => {
  it('đường hoàn chỉnh → completed, qua endScreen 2s và rotatingOut', () => {
    let s = run(['START', 'ACCEPT', 'ROTATED_IN', 'GOODBYE']);
    expect(s.phase).toBe('wrapUp');
    s = run(['VIDEO_ENDED'], s);
    expect(s).toMatchObject({ phase: 'endScreen', outcome: 'completed', endScreenMs: 2000 });
    s = run(['END_SCREEN_DONE'], s);
    expect(s.phase).toBe('rotatingOut');
    s = run(['ROTATED_OUT'], s);
    expect(s).toMatchObject({ phase: 'ended', outcome: 'completed' });
  });
  it('10s không chạm → skipped, không xoay', () => {
    const s = run(['START', 'INCOMING_TIMEOUT']);
    expect(s).toMatchObject({ phase: 'ended', outcome: 'skipped', rotated: false });
  });
  it('chạm kết thúc → endScreen 1s → aborted', () => {
    const s = run(['START', 'ACCEPT', 'ROTATED_IN', 'END_TAP']);
    expect(s).toMatchObject({ phase: 'endScreen', outcome: 'aborted', endScreenMs: 1000 });
  });
  it('nền > 30s → rotatingOut aborted, bỏ qua màn kết thúc', () => {
    const s = run(['START', 'ACCEPT', 'ROTATED_IN', 'BACKGROUND_TIMEOUT']);
    expect(s).toMatchObject({ phase: 'rotatingOut', outcome: 'aborted' });
  });
  it('lỗi ở rotatingIn/playing → rotatingOut failed; lỗi ở incoming → ended failed', () => {
    expect(run(['START', 'ACCEPT', 'ERROR'])).toMatchObject({ phase: 'rotatingOut', outcome: 'failed' });
    expect(run(['START', 'ACCEPT', 'ROTATED_IN', 'ERROR'])).toMatchObject({ phase: 'rotatingOut', outcome: 'failed' });
    expect(run(['START', 'ERROR'])).toMatchObject({ phase: 'ended', outcome: 'failed' });
  });
  it('sự kiện sai pha bị bỏ qua', () => {
    expect(run(['END_TAP', 'VIDEO_ENDED', 'ROTATED_OUT'])).toEqual(initialCallState);
    const ended = run(['START', 'INCOMING_TIMEOUT']);
    expect(run(['END_TAP', 'ERROR', 'ACCEPT'], ended)).toEqual(ended);
  });
});
