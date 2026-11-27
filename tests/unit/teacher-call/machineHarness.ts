import { act, renderHook } from '@testing-library/react-native';
import { useCallMachine, type CallOrientationApi } from '../../../src/features/teacher-call/hooks/useCallMachine';
import type { ResolvedTeacherCall } from '../../../src/core/teacher-call/manifest';
import type { CallOutcome } from '../../../src/core/teacher-call/state';

export const CALL: ResolvedTeacherCall = {
  topicId: 'hello', source: 1, durationMs: 60_000, goodbyeAtMs: 45_000, poster: 2, aiGenerated: true,
};

export function mkOrientation(over: Partial<CallOrientationApi> = {}) {
  const api = {
    enterPortrait: jest.fn(async () => 'ok'),
    restoreLandscape: jest.fn(async () => undefined),
    reapplyImmersive: jest.fn(async () => undefined),
    ...over,
  } satisfies CallOrientationApi;
  return api;
}

export const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

export async function mount(orientation = mkOrientation(), call = CALL) {
  const done: CallOutcome[] = [];
  const hook = await renderHook(
    ({ ending }: { ending: boolean }) => useCallMachine({ call, orientation, sessionEnding: ending, onDone: (o) => done.push(o) }),
    { initialProps: { ending: false } },
  );
  return { ...hook, done, orientation };
}
