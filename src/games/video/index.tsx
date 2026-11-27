import React, { useEffect } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { z } from 'zod';
import { AudioManager } from '../../core/audio';
import { assets } from '../../core/content';
import { FRAME_MIN, navCornerTop, theme, useScreenMetrics, useViewport } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, type GameDefinition, type GameProps } from '../engine';

export const paramsSchema = z.object({ src: z.string(), loop: z.literal(false).default(false) });
export type VideoParams = z.infer<typeof paramsSchema>;

/** Video bài hát: không có điều khiển; phát hết thì báo hoàn thành (host vẫn ăn mừng + trao thưởng). */
export function VideoGame({ params, api }: GameProps<VideoParams>) {
  const source = assets.video(params.src);
  const player = useVideoPlayer(source ?? null, (p) => {
    p.loop = false;
    p.play();
  });
  // Video có tiếng riêng: tắt nhạc nền khi video mount, khôi phục khi unmount.
  useEffect(() => {
    if (source === undefined) return undefined;
    AudioManager.suspendMusic();
    return () => AudioManager.resumeMusic();
  }, [source]);

  // Ra nền/cuộc gọi đến: tạm dừng video, quay lại thì phát tiếp.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') player.play();
      else player.pause();
    });
    return () => sub.remove();
  }, [player]);

  useEffect(() => {
    if (source === undefined) return api.complete(); // thiếu video: không kẹt bé
    const sub = player.addListener('playToEnd', () => api.complete());
    return () => sub.remove();
  }, [player, source, api]);

  const metrics = useScreenMetrics();
  const view = useViewport();
  const { size, shift } = videoPlacement(view.height, metrics);
  return (
    <View style={styles.root} testID="video-game">
      <View style={[styles.frame, size, shift ? { transform: [{ translateY: shift }] } : null]}>
        <VideoView player={player} nativeControls={false} contentFit="cover" style={styles.video} />
      </View>
    </View>
  );
}

/** Khung 16:9 lớn nhất nằm trong vùng chơi (video bài hát là 1920×1080 nên `cover` không cắt gì). */
export function videoFrame(maxW: number, maxH: number): { width: number; height: number } {
  const width = Math.floor(Math.min(maxW, (maxH * 16) / 9));
  return { width, height: Math.round((width * 9) / 16) };
}

/** Khoảng hở giữa đáy cụm nút nhà/quay lại và mép trên khung video. */
const NAV_AIR = 8;

/**
 * Cỡ khung + độ dời xuống (dp). Màn còn dư chiều cao (ít nhất bằng khung nội dung tham chiếu) thì khung nằm hẳn DƯỚI
 * cụm nút nhà/quay lại; màn thấp đúng cỡ tham chiếu thì giữ khung lớn nhất (nút mờ nằm đè lên góc khung).
 */
export function videoPlacement(screenHeight: number, m: { contentWidth: number; contentHeight: number; margin: { top: number; bottom: number }; edge: { top: number } }) {
  const navBottom = navCornerTop(m.edge) + theme.aux.back + NAV_AIR;
  const below = Math.floor(screenHeight - navBottom - m.margin.bottom);
  if (below < FRAME_MIN.height) return { size: videoFrame(m.contentWidth, m.contentHeight), shift: 0 };
  const size = videoFrame(m.contentWidth, Math.min(m.contentHeight, below));
  const centredTop = m.margin.top + (m.contentHeight - size.height) / 2;
  return { size, shift: Math.max(0, Math.ceil(navBottom - centredTop)) };
}

export const videoGame: GameDefinition<VideoParams> = defineLegacyGame({
  type: 'video',
  paramsSchema,
  slots: ['G1'],
  estimatedSeconds: 90,
  itemRules: { min: 1, max: 1, kinds: ['phrase', 'word'] },
  Component: VideoGame,
});
registerGame(videoGame);

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#FFF4D6', borderWidth: 4, borderColor: '#FFFFFF', elevation: 6 },
  video: { flex: 1 },
});
