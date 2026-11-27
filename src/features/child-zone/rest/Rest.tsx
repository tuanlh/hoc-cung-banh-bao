import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { AudioManager } from '../../../core/audio';
import { SceneBackground, SparkleIcon, StarIcon, theme } from '../../../core/ui-kit';
import { ParentButton } from '../ParentButton';

/** Màn nghỉ khi hết giờ: ghi đè mọi màn của bé, không có nút nào cho bé. */
export function Rest({ onOpenParent }: { onOpenParent(): void }) {
  const twinkle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AudioManager.stopAll();
    AudioManager.play('vi/rest', { interrupt: true });
  }, []);

  useEffect(() => {
    twinkle.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(twinkle, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [twinkle]);

  const starOpacityA = twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });
  const starOpacityB = twinkle.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] });

  return (
    <View style={styles.root} testID="rest-screen">
      <SceneBackground scene="night" />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View style={{ position: 'absolute', top: '16%', left: '22%', opacity: starOpacityA }}>
          <StarIcon size={24} filled />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', top: '26%', right: '22%', opacity: starOpacityB }}>
          <SparkleIcon size={20} color={theme.colors.moonGold} />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', top: '44%', left: '14%', opacity: starOpacityB }}>
          <SparkleIcon size={16} color="#FFFFFF" />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', bottom: '24%', right: '18%', opacity: starOpacityA }}>
          <StarIcon size={18} filled />
        </Animated.View>
      </View>
      <ParentButton onOpen={onOpenParent} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.duskSky, overflow: 'hidden' },
});
