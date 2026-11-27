import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

const SCENES = {
  /** Đồng cỏ nắng: màn mở đầu và sảnh. */
  meadow: require('../../../assets/backgrounds/meadow.webp'),
  /** Nền chơi rất nhạt, ít chi tiết để vật cần chạm nổi rõ. */
  play: require('../../../assets/backgrounds/play.webp'),
  /** Trời đêm: màn nghỉ khi hết giờ. */
  night: require('../../../assets/backgrounds/night.webp'),
} as const;

export type SceneName = keyof typeof SCENES;

/**
 * Tranh nền tràn màn, đứng yên (nguyên tắc VIII: nền không gây phân tâm), không nhận chạm.
 * `tint`: phủ nhẹ màu chủ đề lên trên để mỗi chủ đề có sắc riêng.
 */
export function SceneBackground({ scene, tint, tintOpacity = 0.22 }: { scene: SceneName; tint?: string; tintOpacity?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID={`scene-${scene}`}>
      <Image source={SCENES[scene]} style={styles.image} resizeMode="cover" fadeDuration={0} />
      {tint !== undefined && <View style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: tintOpacity }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  image: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
});
