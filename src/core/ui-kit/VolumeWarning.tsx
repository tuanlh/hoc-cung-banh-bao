import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { musicVolume } from '../../../modules/banhbao-device';
import { SpeakerIcon } from './Icons';

export const VOLUME_POLL_MS = 2000;
/** Nhấp nháy ~1Hz (≤ 3 lần/giây theo constitution). */
export const BLINK_HALF_MS = 500;

/** Hook: true khi âm lượng media hệ thống = 0 (đọc qua module native, thăm dò 2s/lần). */
export function useSystemMuted(read: () => number | undefined = musicVolume): boolean {
  const [muted, setMuted] = useState(() => read() === 0);
  useEffect(() => {
    const id = setInterval(() => setMuted(read() === 0), VOLUME_POLL_MS);
    return () => clearInterval(id);
  }, [read]);
  return muted;
}

/** Icon loa gạch chéo nhấp nháy khi âm lượng máy bằng 0 (bé nhìn thấy, người lớn biết bật tiếng). */
export function VolumeWarning({ muted, style }: { muted: boolean; style?: object }) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!muted) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.25, duration: BLINK_HALF_MS, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: BLINK_HALF_MS, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [muted, opacity]);
  if (!muted) return null;
  return (
    <Animated.View style={[styles.box, style, { opacity }]} pointerEvents="none" testID="volume-warning">
      <SpeakerIcon muted />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ box: { position: 'absolute' } });
