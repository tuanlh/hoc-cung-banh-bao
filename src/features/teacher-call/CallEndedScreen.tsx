import React, { useEffect, useRef } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { AudioManager } from '../../core/audio';
import { PhoneIcon } from './icons';

export const CALL_END_SFX = 'sfx/call-end';

/**
 * Màn "Cuộc gọi đã kết thúc" (FR-023): dọc, KHÔNG chữ, poster mờ + biểu tượng gác máy đỏ.
 * Tiếng "tút" `sfx/call-end` (kênh sfx) chỉ phát khi không có giọng đang nói (nguyên tắc III).
 */
export function CallEndedScreen({ poster, durationMs, onDone }: { poster: ImageSourcePropType; durationMs: number; onDone(): void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!AudioManager.isVoicePlaying) AudioManager.play(CALL_END_SFX, { channel: 'sfx' }).catch(() => undefined);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => done.current(), durationMs);
    return () => clearTimeout(t);
  }, [durationMs]);
  return (
    <View style={styles.root} testID="call-ended" pointerEvents="none">
      <Image source={poster} blurRadius={24} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <View style={styles.dim} />
      <View style={styles.badge}>
        <PhoneIcon size={64} hangUp />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  badge: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#E5303A', alignItems: 'center', justifyContent: 'center' },
});
