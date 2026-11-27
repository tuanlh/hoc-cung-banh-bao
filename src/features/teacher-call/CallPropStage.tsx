import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { assets, type LearningItem } from '../../core/content';
import { activePropCue } from '../../core/teacher-call/manifest';
import type { PropCue } from '../../core/teacher-call/schema';
import { ContentLabel } from '../../core/ui-kit';
import { useInsets } from './hooks/useInsets';

export const PROP_CARD_WIDTH = 136;
export const PROP_CARD_HEIGHT = 156;
export const PROP_SAFE_LEFT = 16;
export const PROP_SAFE_BOTTOM_OFFSET = 112;

const TOPIC_ACCENT: Record<string, string> = {
  hello: '#9BF6FF',
  animals: '#CAFFBF',
  'fruits-food': '#FFD6A5',
  'things-toys': '#FFC6FF',
  numbers: '#BDB2FF',
  alphabet: '#FDFFB6',
};

const SPARKLE_ANGLES = [0, 60, 120, 180, 240, 300] as const;

function toLabelItem(cue: PropCue): Pick<LearningItem, 'id' | 'en' | 'kind' | 'letter' | 'value'> {
  if (cue.kind === 'letter') {
    const ch = cue.label.trim().charAt(0).toUpperCase();
    return { id: `prop-${cue.id}`, en: ch, kind: 'letter', letter: ch };
  }
  if (cue.kind === 'number') {
    const v = Number.parseInt(cue.label, 10);
    return { id: `prop-${cue.id}`, en: cue.label, kind: 'number', value: Number.isFinite(v) ? v : undefined };
  }
  return { id: `prop-${cue.id}`, en: cue.label, kind: cue.kind };
}

function SparkleDot({
  angleDeg,
  progress,
  color,
}: {
  angleDeg: number;
  progress: { value: number };
  color: string;
}) {
  const rad = (angleDeg * Math.PI) / 180;
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    const dist = 20 + p * 56;
    const opacity = p <= 0.01 ? 0 : p < 0.3 ? p / 0.3 : Math.max(0, 1 - (p - 0.3) / 0.7);
    const scale = 0.5 + (1 - p) * 0.7;
    return {
      opacity,
      transform: [
        { translateX: Math.cos(rad) * dist },
        { translateY: Math.sin(rad) * dist },
        { scale },
      ],
    };
  }, [rad]);
  return <Animated.View pointerEvents="none" style={[styles.sparkle, { backgroundColor: color }, style]} />;
}

export interface CallPropStageProps {
  topicId: string;
  propCues?: readonly PropCue[];
  positionMs: number;
}

/**
 * Thẻ đạo cụ Show-and-Tell góc dưới-trái: trồi lên đồng bộ theo lời cô Anna, lắc nhẹ khi giữ trên tay,
 * phát quầng sáng vàng dịu khi đến lượt bé nói (`listen`), chạm để nảy + lấp lánh (chỉ thị giác, không chấm điểm).
 */
export function CallPropStage({ topicId, propCues, positionMs }: CallPropStageProps) {
  const insets = useInsets();
  const cue = useMemo(() => activePropCue(propCues, positionMs), [propCues, positionMs]);
  const isListening = Boolean(cue && cue.listenStartMs !== undefined && positionMs >= cue.listenStartMs);

  const enterY = useSharedValue(48);
  const enterScale = useSharedValue(0.8);
  const enterOpacity = useSharedValue(0);
  const sway = useSharedValue(0);
  const tapScale = useSharedValue(1);
  const sparkle = useSharedValue(0);
  const halo = useSharedValue(0);
  const [sparkCount, setSparkCount] = useState(0);
  const prevCueId = useRef<string | null>(null);

  useEffect(() => {
    const id = cue?.id ?? null;
    if (id === prevCueId.current) return;
    prevCueId.current = id;
    if (!id) {
      cancelAnimation(sway);
      return;
    }
    enterY.value = 44;
    enterScale.value = 0.78;
    enterOpacity.value = 0;
    sway.value = -1;
    enterY.value = withSpring(0, { damping: 14, stiffness: 185 });
    enterScale.value = withSpring(1, { damping: 13, stiffness: 210 });
    enterOpacity.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.quad) });
    sway.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
        withTiming(-1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
  }, [cue?.id, enterOpacity, enterScale, enterY, sway]);

  useEffect(() => {
    if (!isListening) {
      cancelAnimation(halo);
      halo.value = withTiming(0, { duration: 200 });
      return;
    }
    halo.value = 0.45;
    halo.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.45, { duration: 700, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
  }, [isListening, halo]);

  useEffect(() => () => {
    cancelAnimation(enterY);
    cancelAnimation(enterScale);
    cancelAnimation(enterOpacity);
    cancelAnimation(sway);
    cancelAnimation(tapScale);
    cancelAnimation(sparkle);
    cancelAnimation(halo);
  }, [enterOpacity, enterScale, enterY, halo, sparkle, sway, tapScale]);

  const onTapProp = useCallback(() => {
    tapScale.value = withSequence(
      withSpring(1.16, { damping: 9, stiffness: 300 }),
      withSpring(1, { damping: 12, stiffness: 200 }),
    );
    sparkle.value = 0;
    sparkle.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.quad) });
    setSparkCount((n) => n + 1);
  }, [sparkle, tapScale]);

  const cardAnim = useAnimatedStyle(() => ({
    opacity: enterOpacity.value,
    transform: [
      { translateY: enterY.value + sway.value * 3 },
      { rotate: `${sway.value * 2.5}deg` },
      { scale: enterScale.value * tapScale.value },
    ],
  }));

  const haloAnim = useAnimatedStyle(() => ({
    opacity: halo.value,
    transform: [{ scale: 1 + halo.value * 0.08 }],
  }));

  if (!cue) return null;

  const accent = TOPIC_ACCENT[topicId] ?? '#FFD6A5';
  const imgSource = assets.image(cue.image);
  const labelItem = toLabelItem(cue);

  return (
    <View
      pointerEvents="box-none"
      testID="call-prop-stage"
      style={[styles.stage, { left: PROP_SAFE_LEFT, bottom: PROP_SAFE_BOTTOM_OFFSET + insets.bottom }]}
    >
      <Animated.View style={[styles.cardWrap, cardAnim]}>
        {isListening && (
          <Animated.View pointerEvents="none" testID="call-prop-listen-halo" style={[styles.halo, haloAnim]} />
        )}
        <Pressable
          testID="call-prop-tap"
          accessibilityRole="none"
          accessibilityLabel={cue.label}
          onPress={onTapProp}
          style={[styles.card, { borderColor: isListening ? '#FFD166' : accent }]}
        >
          <View style={[styles.imageBox, { backgroundColor: `${accent}44` }]}>
            {imgSource !== undefined && (
              <Image source={imgSource} resizeMode="contain" style={styles.image} testID="call-prop-image" />
            )}
          </View>
          <View style={styles.labelWrap} pointerEvents="none">
            <ContentLabel item={labelItem} fitWidth={116} highlight={isListening} />
          </View>
        </Pressable>
        {sparkCount > 0 && (
          <View pointerEvents="none" testID="call-prop-sparkles" style={styles.sparkleCenter}>
            {SPARKLE_ANGLES.map((deg, idx) => (
              <SparkleDot
                key={deg}
                angleDeg={deg}
                progress={sparkle}
                color={idx % 2 === 0 ? '#FFD166' : '#FFFFFF'}
              />
            ))}
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    position: 'absolute',
    width: PROP_CARD_WIDTH,
    height: PROP_CARD_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardWrap: {
    width: PROP_CARD_WIDTH,
    height: PROP_CARD_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: PROP_CARD_WIDTH + 12,
    height: PROP_CARD_HEIGHT + 12,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 209, 102, 0.34)',
    borderWidth: 3,
    borderColor: '#FFD166',
  },
  card: {
    width: PROP_CARD_WIDTH,
    height: PROP_CARD_HEIGHT,
    borderRadius: 22,
    borderWidth: 3,
    backgroundColor: 'rgba(255, 253, 245, 0.96)',
    padding: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  imageBox: {
    width: 112,
    height: 92,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: 84,
    height: 84,
  },
  labelWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkleCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkle: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#FF9F1C',
  },
});
