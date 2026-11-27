import React, { useEffect } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { AudioManager } from '../../core/audio';
import type { PropCue } from '../../core/teacher-call/schema';
import { VolumeWarning, useSystemMuted } from '../../core/ui-kit/VolumeWarning';
import { useViewport } from '../../core/ui-kit/viewport';
import { CallBottomBar } from './CallBottomBar';
import { CallPlayer, type SeekRequest } from './CallPlayer';
import { CallPropStage } from './CallPropStage';
import { CallTopBar } from './CallTopBar';
import { useInsets } from './hooks/useInsets';

export const PIP_TOP_OFFSET = 72;
/** Cửa sổ dọc "mập" hơn mức này thì `cover` sẽ cắt quá 1/4 bề ngang video 9:16 → chuyển sang `contain`. */
export const COVER_MAX_ASPECT = 0.75;

/**
 * Bố cục theo hình dạng cửa sổ ĐANG CÓ (không theo việc xoay máy thành công hay không): dọc → video phủ màn;
 * ngang (màn lớn bỏ qua khoá hướng, hoặc xoay thất bại) → khung 9:16 giữa màn trên nền mờ.
 */
export function callFrame(width: number, height: number): { wide: boolean; contain: boolean } {
  const wide = width > height;
  return { wide, contain: wide || width / Math.max(1, height) > COVER_MAX_ASPECT };
}

interface Props {
  source: number;
  poster: ImageSourcePropType;
  positionMs: number;
  paused: boolean;
  seek?: SeekRequest;
  topicId?: string;
  propCues?: readonly PropCue[];
  /** PiP camera: chỉ hiển thị preview. */
  pip?: React.ReactNode;
  onPosition(ms: number): void;
  onVideoEnd(): void;
  onError(): void;
  onEndTap(): void;
}

/**
 * Màn gọi dọc: video phủ toàn màn; nút kết thúc ở giữa dưới là điều khiển thoát duy nhất (FR-021).
 * Đạo cụ Show-and-Tell ở góc dưới-trái có thể chạm để nảy/lấp lánh thị giác (không chấm điểm, không ngắt lời cô).
 */
export function CallScreen({
  source, poster, positionMs, paused, seek, topicId, propCues,
  pip, onPosition, onVideoEnd, onError, onEndTap,
}: Props) {
  const insets = useInsets();
  const systemMuted = useSystemMuted();
  const view = useViewport();
  const { wide, contain } = callFrame(view.width, view.height);

  useEffect(() => {
    AudioManager.suspendMusic();
    return () => AudioManager.resumeMusic();
  }, []);

  return (
    <View style={styles.root} testID="call-screen">
      {contain ? <Image source={poster} blurRadius={24} resizeMode="cover" style={StyleSheet.absoluteFill} pointerEvents="none" testID="call-backdrop" /> : null}
      {/* Một cây view duy nhất cho mọi hình dạng cửa sổ: đổi bố cục không được dựng lại trình phát (video sẽ chạy lại từ đầu). */}
      <View pointerEvents="none" testID="call-video-frame" style={wide ? styles.wideFrame : StyleSheet.absoluteFill}>
        <CallPlayer source={source} paused={paused} seek={seek} contain={contain} onPosition={onPosition} onEnd={onVideoEnd} onError={onError} />
      </View>
      <CallTopBar positionMs={positionMs} />
      {pip ? <View pointerEvents="none" testID="call-pip-box" style={[styles.pip, { top: insets.top + PIP_TOP_OFFSET }]}>{pip}</View> : null}
      {topicId && propCues?.length ? <CallPropStage topicId={topicId} propCues={propCues} positionMs={positionMs} /> : null}
      <VolumeWarning muted={systemMuted} style={{ top: insets.top + 12, left: 16 }} />
      <CallBottomBar onEnd={onEndTap} cameraOn={!!pip} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  wideFrame: { height: '100%', aspectRatio: 9 / 16, alignSelf: 'center' },
  pip: { position: 'absolute', right: 12, width: 96, height: 128 },
});
