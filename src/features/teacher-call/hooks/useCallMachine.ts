import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { BACKGROUND_RESUME_MS, callReducer, initialCallState, INCOMING_TIMEOUT_MS } from '../../../core/teacher-call/callMachine';
import type { ResolvedTeacherCall } from '../../../core/teacher-call/manifest';
import { useTeacherCallState, type CallOutcome } from '../../../core/teacher-call/state';
import { qaEvent } from '../../../core/qa';
import type { SeekRequest } from '../CallPlayer';

/** Trần phát khi vào wrapUp (giờ chơi hết): ≤ 15 s rồi sang màn kết thúc. */
export const WRAP_UP_CAP_MS = 15_000;
export const MANIFEST_VERSION = 1;

/** Tách riêng để test bảng kiểm vòng đời. */
export const backgroundDecision = (awayMs: number): 'resume' | 'abort' => (awayMs > BACKGROUND_RESUME_MS ? 'abort' : 'resume');

export interface CallOrientationApi {
  enterPortrait(): Promise<unknown>;
  restoreLandscape(): Promise<void>;
  reapplyImmersive?(): Promise<void>;
}

interface Options {
  call: ResolvedTeacherCall;
  orientation: CallOrientationApi;
  /** Session đang `ending` (hết giờ chơi). */
  sessionEnding: boolean;
  /** Đang xin camera (Parent Gate/đồng ý) ở màn gọi đến: tạm hoãn timeout 10 s. */
  holdIncoming?: boolean;
  onDone(outcome: CallOutcome): void;
}

/** Máy trạng thái cuộc gọi + hiệu ứng phụ (xoay, giờ chơi, vòng đời nền, ghi kết quả). */
export function useCallMachine({ call, orientation, sessionEnding, holdIncoming = false, onDone }: Options) {
  const [state, dispatch] = useReducer(callReducer, initialCallState);
  const [positionMs, setPositionMs] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seek, setSeek] = useState<SeekRequest | undefined>();
  const orientationRef = useRef(orientation);
  orientationRef.current = orientation;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const positionRef = useRef(0);
  const finished = useRef(false);

  useEffect(() => { dispatch({ type: 'START' }); }, []);

  // Khôi phục ngang khi unmount bất kỳ lý do gì (an toàn, idempotent).
  useEffect(() => () => { Promise.resolve(orientationRef.current.restoreLandscape()).catch(() => undefined); }, []);

  // Sự kiện QA (no-op ở bản phát hành): mốc vào các pha chính của cuộc gọi.
  useEffect(() => {
    if (state.phase === 'incoming') qaEvent('call_incoming', { topic: call.topicId });
    else if (state.phase === 'playing') qaEvent('call_start', { topic: call.topicId });
    else if (state.phase === 'endScreen') qaEvent('call_ended_screen', { topic: call.topicId, outcome: state.outcome });
  }, [state.phase, state.outcome, call.topicId]);

  useEffect(() => {
    if (state.phase !== 'incoming' || holdIncoming) return undefined;
    const t = setTimeout(() => dispatch({ type: 'INCOMING_TIMEOUT' }), INCOMING_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [state.phase, holdIncoming]);

  useEffect(() => {
    if (state.phase !== 'rotatingIn') return undefined;
    let cancelled = false;
    orientationRef.current.enterPortrait().then(
      () => {
        if (cancelled) return;
        qaEvent('call_rotate_portrait');
        dispatch({ type: 'ROTATED_IN' });
      },
      () => { if (!cancelled) dispatch({ type: 'ERROR' }); },
    );
    return () => { cancelled = true; };
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== 'rotatingOut') return undefined;
    let cancelled = false;
    const fin = () => {
      if (cancelled) return;
      qaEvent('call_rotate_landscape');
      dispatch({ type: 'ROTATED_OUT' });
    };
    orientationRef.current.restoreLandscape().then(fin, fin);
    return () => { cancelled = true; };
  }, [state.phase]);

  // Hết giờ chơi giữa cuộc gọi: tua tới goodbyeAtMs (nếu chưa qua), phát ≤ 15 s.
  useEffect(() => {
    if (!sessionEnding || state.phase !== 'playing') return;
    dispatch({ type: 'GOODBYE' });
    if (positionRef.current < call.goodbyeAtMs) setSeek((s) => ({ toMs: call.goodbyeAtMs, nonce: (s?.nonce ?? 0) + 1 }));
  }, [sessionEnding, state.phase, call.goodbyeAtMs]);

  useEffect(() => {
    if (state.phase !== 'wrapUp') return undefined;
    const t = setTimeout(() => dispatch({ type: 'VIDEO_ENDED' }), WRAP_UP_CAP_MS);
    return () => clearTimeout(t);
  }, [state.phase]);

  // Vòng đời: nền/màn tắt → tạm dừng; ≤ 30 s tiếp tục, > 30 s → aborted (không màn kết thúc).
  useEffect(() => {
    let leftAt: number | null = null;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') {
        leftAt = Date.now();
        setPaused(true);
      } else if (s === 'active' && leftAt !== null) {
        const away = Date.now() - leftAt;
        leftAt = null;
        if (backgroundDecision(away) === 'abort') dispatch({ type: 'BACKGROUND_TIMEOUT' });
        else {
          setPaused(false);
          void orientationRef.current.reapplyImmersive?.();
        }
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (state.phase !== 'ended' || finished.current) return;
    finished.current = true;
    const outcome = state.outcome ?? 'failed';
    useTeacherCallState.getState().record(call.topicId, outcome, MANIFEST_VERSION);
    qaEvent('call_end', { topic: call.topicId, outcome });
    onDoneRef.current(outcome);
  }, [state.phase, state.outcome, call.topicId]);

  const onPosition = useCallback((ms: number) => {
    positionRef.current = ms;
    setPositionMs(ms);
    if (ms >= call.goodbyeAtMs) dispatch({ type: 'GOODBYE' });
  }, [call.goodbyeAtMs]);

  return {
    state,
    positionMs,
    paused,
    seek,
    onPosition,
    accept: useCallback(() => dispatch({ type: 'ACCEPT' }), []),
    endTap: useCallback(() => {
      qaEvent('call_end_tap');
      dispatch({ type: 'END_TAP' });
    }, []),
    videoEnded: useCallback(() => dispatch({ type: 'VIDEO_ENDED' }), []),
    videoError: useCallback(() => dispatch({ type: 'ERROR' }), []),
    endScreenDone: useCallback(() => dispatch({ type: 'END_SCREEN_DONE' }), []),
  };
}
