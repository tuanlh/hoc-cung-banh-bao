import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { BLOCK_H, BLOCK_W, CYCLE_MS, LOGO_FRAME, SLOTS, blockKeyframes } from './logoOrbit';

const RING_BACK = require('../../../../assets/logo/ring-back.png');
const RING_FRONT = require('../../../../assets/logo/ring-front.png');
/** Cùng thứ tự với SLOTS: A ở trên, B dưới phải, 1 dưới trái. */
const BLOCKS: ImageSourcePropType[] = [
  require('../../../../assets/logo/block-a.png'),
  require('../../../../assets/logo/block-b.png'),
  require('../../../../assets/logo/block-1.png'),
];

/** Logo app (nền trong suốt) chuyển động như đang tải: 3 khối chạy vòng tròn giữa hai nửa vòng sáng đứng yên. */
export function LoadingLogo({ size, testID }: { size: number; testID?: string }) {
  const phase = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    phase.setValue(0);
    const loop = Animated.loop(Animated.timing(phase, { toValue: 1, duration: CYCLE_MS, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [phase]);

  const unit = size / LOGO_FRAME;
  const motions = useMemo(
    () =>
      BLOCKS.map((_, i) => {
        const k = blockKeyframes(i);
        const along = (values: number[]) => phase.interpolate({ inputRange: k.inputRange, outputRange: values });
        return [
          { translateX: along(k.dx.map((v) => v * unit)) },
          { translateY: along(k.dy.map((v) => v * unit)) },
          { scale: along(k.scale) },
        ];
      }),
    [phase, unit],
  );

  return (
    <View style={{ width: size, height: size }} testID={testID}>
      <Image source={RING_BACK} style={styles.layer} fadeDuration={0} />
      {BLOCKS.map((source, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: (SLOTS[i]!.x - BLOCK_W / 2) * unit,
            top: (SLOTS[i]!.y - BLOCK_H / 2) * unit,
            width: BLOCK_W * unit,
            height: BLOCK_H * unit,
            transform: motions[i]!,
          }}
        >
          <Image source={source} style={styles.fill} resizeMode="contain" fadeDuration={0} />
        </Animated.View>
      ))}
      <Image source={RING_FRONT} style={styles.layer} fadeDuration={0} />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  fill: { width: '100%', height: '100%' },
});
