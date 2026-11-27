import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTeacherCallPrefs } from '../../core/teacher-call/prefs';
import { SkipIcon } from './icons';

/** Phụ huynh có ~8 s để qua cổng; không thì cuộc gọi tiếp tục không camera. */
export const CAMERA_GATE_TIMEOUT_MS = 8_000;
/** Trần cho màn đồng ý (phụ huynh đã qua cổng nhưng bỏ đi): quá thì bỏ qua, cuộc gọi tiếp tục. */
export const CAMERA_CONSENT_CAP_MS = 45_000;

export type ParentGateComponent = React.ComponentType<{ onPass(): void; onFail(): void; timeoutMs?: number }>;
export type ConsentScreenComponent = React.ComponentType<{ onDone(): void }>;

export interface CameraDecisionUi {
  ParentGate: ParentGateComponent;
  ConsentScreen: ConsentScreenComponent;
}

/**
 * Xin camera ngay trong luồng cuộc gọi lần đầu (yêu cầu người dùng 2026-11-22), TRƯỚC khi video chạy.
 * Hiến pháp IV/V: đồng ý camera + nhãn AI luôn sau Parent Gate, bé không tự bấm được: ParentGate → ConsentScreen → hộp thoại OS.
 * `ParentGate` và `ConsentScreen` được truyền từ `app-shell` để không tạo import chéo sang `parent-zone`.
 * Bỏ qua (nút icon "để sau", sai/hết giờ ở cổng, hết trần ở màn đồng ý) = từ chối êm: ghi nhớ, cuộc gọi vẫn diễn ra không camera.
 * `onDone` luôn được gọi đúng một lần.
 */
export function CameraDecision({
  onDone,
  ParentGate,
  ConsentScreen,
}: {
  onDone(): void;
  ParentGate?: ParentGateComponent;
  ConsentScreen?: ConsentScreenComponent;
}) {
  const [step, setStep] = useState<'gate' | 'consent'>('gate');
  const [finished, setFinished] = useState(false);
  const finishedRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const finish = useCallback((decline: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFinished(true);
    if (decline) useTeacherCallPrefs.getState().decline();
    onDoneRef.current();
  }, []);

  useEffect(() => {
    if (!ParentGate || !ConsentScreen) finish(true);
  }, [ParentGate, ConsentScreen, finish]);

  useEffect(() => {
    if (step !== 'consent' || finished) return undefined;
    const t = setTimeout(() => finish(true), CAMERA_CONSENT_CAP_MS);
    return () => clearTimeout(t);
  }, [step, finished, finish]);

  if (finished || !ParentGate || !ConsentScreen) return null;
  return (
    <View style={styles.root} testID="camera-decision">
      {step === 'gate' ? (
        <ParentGate onPass={() => setStep('consent')} onFail={() => finish(true)} timeoutMs={CAMERA_GATE_TIMEOUT_MS} />
      ) : (
        <View style={styles.center}>
          <ConsentScreen onDone={() => finish(false)} />
        </View>
      )}
      <Pressable testID="camera-skip" accessibilityLabel="Để sau" hitSlop={16} style={styles.skip} onPress={() => finish(true)}>
        <SkipIcon />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: '#FFF8EC' },
  center: { flex: 1, justifyContent: 'center', padding: 24 },
  skip: { position: 'absolute', right: 16, bottom: 16, width: 56, height: 56, borderRadius: 28, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
});
