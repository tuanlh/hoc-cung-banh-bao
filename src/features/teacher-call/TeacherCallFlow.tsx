import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { getSessionTimer } from '../../core/session-timer';
import { useStageNativeMode } from '../../core/ui-kit/viewport';
import { needsCameraDecision, useTeacherCallPrefs } from '../../core/teacher-call/prefs';
import type { ResolvedTeacherCall } from '../../core/teacher-call/manifest';
import {
  CameraDecision,
  type ConsentScreenComponent,
  type ParentGateComponent,
} from './CameraDecision';
import { CameraPip } from './CameraPip';
import { useCameraGate } from './hooks/useCameraGate';
import { CallEndedScreen } from './CallEndedScreen';
import { CallScreen } from './CallScreen';
import { CallTransition } from './CallTransition';
import { useCallMachine } from './hooks/useCallMachine';
import { useCallOrientation } from './hooks/useCallOrientation';
import { IncomingCallScreen } from './IncomingCallScreen';

export interface TeacherCallFlowProps {
  call: ResolvedTeacherCall;
  onDone(): void;
  ParentGate?: ParentGateComponent;
  ConsentScreen?: ConsentScreenComponent;
}

/** Luồng cuộc gọi: incoming → (xoay dọc) → gọi → kết thúc → (xoay ngang) → onDone. */
export function TeacherCallFlow({ call, onDone, ParentGate, ConsentScreen }: TeacherCallFlowProps) {
  const orientation = useCallOrientation();
  // Lần đầu chưa có quyết định camera: xin NGAY khi bé nhận cuộc gọi (Parent Gate → đồng ý → OS), trước khi video chạy.
  const [deciding, setDeciding] = useState(false);
  const m = useCallMachine({ call, orientation, holdIncoming: deciding, onDone });
  const { accept } = m;
  // Không khoá theo giờ giữa cuộc gọi: hết giờ thì video vẫn chạy hết, thoát luồng gọi mới sang màn nghỉ.
  useEffect(() => getSessionTimer().hold(), []);
  // Đổi pha (sau khi đồng ý camera: incoming → … → playing) thì gate đọc lại quyền.
  const camera = useCameraGate(m.state.phase);
  const onAccept = useCallback(() => {
    if (needsCameraDecision(useTeacherCallPrefs.getState())) setDeciding(true);
    else accept();
  }, [accept]);
  const onDecided = useCallback(() => { setDeciding(false); accept(); }, [accept]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  const { phase } = m.state;
  // Xem video cũng là giờ chơi: ô gọi cô luôn mở nên bé có thể gọi khi chưa vào game nào (phiên còn idle, không đếm giờ).
  // Bắt đầu đếm khi video chạy; lời mời bị bỏ qua thì không tính. start() không làm gì nếu phiên đã chạy.
  useEffect(() => {
    if (phase === 'playing') getSessionTimer().start();
  }, [phase]);
  // Video cô giáo và khung camera vẽ đúng điểm ảnh thật của máy: tắt sân khấu ảo trong lúc gọi (đổi khi màn đang
  // mờ đen; cây view giữ nguyên nên trình phát không bị dựng lại).
  useStageNativeMode(phase === 'playing' || phase === 'wrapUp' || phase === 'endScreen');
  let body: React.ReactNode = <View style={styles.black} />;
  if (phase === 'incoming') body = <IncomingCallScreen poster={call.poster} onAccept={onAccept} />;
  else if (phase === 'playing' || phase === 'wrapUp') {
    body = (
      <CallScreen
        source={call.source}
        poster={call.poster}
        positionMs={m.positionMs}
        paused={m.paused}
        topicId={call.topicId}
        propCues={call.propCues}
        pip={camera.active ? <CameraPip onError={camera.reportError} /> : undefined}
        onPosition={m.onPosition}
        onVideoEnd={m.videoEnded}
        onError={m.videoError}
        onEndTap={m.endTap}
      />
    );
  } else if (phase === 'endScreen') {
    body = <CallEndedScreen poster={call.poster} durationMs={m.state.endScreenMs ?? 2000} onDone={m.endScreenDone} />;
  }
  return (
    <View style={styles.root} testID="teacher-call">
      {body}
      {deciding && m.state.phase === 'incoming' ? (
        <CameraDecision onDone={onDecided} ParentGate={ParentGate} ConsentScreen={ConsentScreen} />
      ) : null}
      <CallTransition opacity={orientation.opacity} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  black: { flex: 1, backgroundColor: '#000' },
});
