import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { AudioManager } from '../../../core/audio';
import { SceneBackground, SparkleIcon, StarIcon, theme, useScreenMetrics } from '../../../core/ui-kit';
import { LoadingLogo } from './LoadingLogo';

export const SPLASH_MAX_MS = 4000;

export function greetingFor(hour: number): string {
  if (hour < 12) return 'vi/greeting-morning';
  if (hour < 18) return 'vi/greeting-afternoon';
  return 'vi/greeting-evening';
}

/** Logo ứng dụng (3 khối chạy vòng như đang tải) + lời chào theo buổi. Tự chuyển tiếp khi nói xong (tối đa 4 giây). */
export function Splash({ onDone, hour = new Date().getHours() }: { onDone(): void; hour?: number }) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const intro = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        onDoneRef.current();
      }
    };
    const t = setTimeout(finish, SPLASH_MAX_MS);
    AudioManager.play('vi/app-title').then(() => AudioManager.play(greetingFor(hour))).then(finish);
    return () => {
      done = true;
      clearTimeout(t);
    };
  }, [hour]);

  useEffect(() => {
    intro.setValue(0);
    const anim = Animated.timing(intro, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(1.2)), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [intro]);

  const { contentHeight } = useScreenMetrics();
  const logoSize = Math.round(Math.min(260, contentHeight * 0.74));
  const scale = intro.interpolate({ inputRange: [0, 1], outputRange: [0.84, 1] });

  return (
    <View style={styles.root} testID="splash">
      <SceneBackground scene="meadow" />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={{ position: 'absolute', top: '18%', left: '24%' }}><SparkleIcon size={22} color="#FFD166" /></View>
        <View style={{ position: 'absolute', top: '22%', right: '22%' }}><StarIcon size={24} filled /></View>
        <View style={{ position: 'absolute', bottom: '22%', left: '20%' }}><StarIcon size={20} filled /></View>
        <View style={{ position: 'absolute', bottom: '24%', right: '24%' }}><SparkleIcon size={18} color="#FFFFFF" /></View>
      </View>
      <Animated.View style={{ opacity: intro, transform: [{ scale }] }}>
        <LoadingLogo size={logoSize} testID="splash-logo" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bg, overflow: 'hidden' },
});
