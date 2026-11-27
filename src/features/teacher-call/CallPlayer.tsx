import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useSettings } from '../../core/storage/settings';

export interface SeekRequest { toMs: number; nonce: number }

interface Props {
  source: number;
  paused: boolean;
  seek?: SeekRequest;
  onPosition(ms: number): void;
  onEnd(): void;
  onError(): void;
  /** Cửa sổ ngang hoặc gần vuông (xem `callFrame`): khung 9:16 `contain` thay vì `cover`. */
  contain?: boolean;
}

/**
 * Video dọc 9:16 phủ toàn màn, không điều khiển native, không nhận chạm (QĐ-9).
 * TODO Gate B: chọn `surfaceType` ('surfaceView' | 'textureView') theo số đo A22; hiện dùng mặc định của expo-video.
 */
export function CallPlayer({ source, paused, seek, onPosition, onEnd, onError, contain = false }: Props) {
  const voiceVolume = useSettings((s) => s.voiceVolume);
  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.5;
    p.volume = voiceVolume;
    p.play();
  });

  useEffect(() => {
    try {
      player.volume = voiceVolume;
    } catch {
      /* bỏ qua nếu player chưa sẵn sàng */
    }
  }, [player, voiceVolume]);

  useEffect(() => {
    const subs = [
      player.addListener('playToEnd', () => onEnd()),
      player.addListener('statusChange', (e: { status?: string }) => { if (e?.status === 'error') onError(); }),
      player.addListener('timeUpdate', (e: { currentTime?: number }) => onPosition(Math.round((e?.currentTime ?? 0) * 1000))),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [player, onEnd, onError, onPosition]);

  useEffect(() => {
    try {
      if (paused) player.pause();
      else player.play();
    } catch {
      onError();
    }
  }, [paused, player, onError]);

  useEffect(() => {
    if (!seek) return;
    try {
      player.currentTime = seek.toMs / 1000;
    } catch {
      /* seek lỗi: bỏ qua, video vẫn chạy tiếp */
    }
  }, [seek, player]);

  return <VideoView player={player} nativeControls={false} contentFit={contain ? 'contain' : 'cover'} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}
