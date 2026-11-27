import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { qaEvent } from '../../core/qa';
import { SceneBackground, SparkleIcon, StarIcon, theme } from '../../core/ui-kit';

export const TRANSITION_MS = 2000;
/** Âm chúc mừng ngắn KHÔNG LỜI khi xong một game (thay câu khen giọng nói). */
export const ROUND_WIN_SFX = 'sfx/round-win';

/** 3 icon sao nhỏ ở trên giữa (chỉ biểu tượng, không chữ, không tính vùng chạm). */
export function LessonStars({ total = 3, completed, size = 32 }: { total?: number; completed: number; size?: number }) {
  return (
    <View testID="lesson-stars" pointerEvents="none" style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
      {Array.from({ length: total }, (_, i) => (
        <StarIcon key={i} size={size} filled={i < completed} />
      ))}
    </View>
  );
}

export interface TransitionScreenProps {
  /** Số game đã xong (1..2): sao thứ `completed` bay vào. */
  completed: number;
  total?: number;
  onDone: () => void;
  /** Preload game kế, chạy song song; onDone chỉ gọi khi cả timer và preload xong (lỗi preload bị bỏ qua). */
  preload?: () => Promise<unknown>;
  /**
   * Hệ số thời gian cho QA (>1 = nhanh hơn). TODO: khi src/core/qa tồn tại, mặc định lấy timeScale từ đó.
   */
  timeScale?: number;
  testID?: string;
}

/** Warm sfx sao ngay khi vào màn (GameHost không còn preload sfx/pop); phát ở ~35% thời gian nên kịp nạp. */
function warmStarSfx() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { AudioManager } = require('../../core/audio');
    void Promise.resolve(AudioManager.preload([ROUND_WIN_SFX])).catch(() => undefined);
  } catch {
    /* không có audio (test) */
  }
}

function playStarSfx() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { AudioManager } = require('../../core/audio');
    void AudioManager.play(ROUND_WIN_SFX, { channel: 'sfx' });
  } catch {
    /* không có audio (test) */
  }
}

/** Màn chuyển giữa 2 game ≈ 2 giây: ngôi sao vừa đạt bay vào hàng sao lớn kèm âm chúc mừng; không nút, không chữ. */
export function TransitionScreen({
  completed, total = 3, onDone, preload, timeScale = 1, testID = 'screen-transition-lesson',
}: TransitionScreenProps) {
  const fly = useRef(new Animated.Value(0)).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const ms = Math.max(1, TRANSITION_MS / Math.max(timeScale, 0.01));
    let cancelled = false;
    let timerDone = false;
    let preloadDone = !preload;
    let fired = false;
    qaEvent('transition_start', { completed });
    warmStarSfx();
    const finish = () => {
      if (!cancelled && !fired && timerDone && preloadDone) {
        fired = true;
        qaEvent('transition_end', { completed });
        doneRef.current();
      }
    };
    Animated.timing(fly, { toValue: 1, duration: ms * 0.45, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }).start();
    const starTimer = setTimeout(playStarSfx, ms * 0.15);
    const doneTimer = setTimeout(() => { timerDone = true; finish(); }, ms);
    if (preload) {
      Promise.resolve()
        .then(preload)
        .catch(() => undefined)
        .then(() => { preloadDone = true; finish(); });
    }
    return () => {
      cancelled = true;
      clearTimeout(starTimer);
      clearTimeout(doneTimer);
    };
  }, [fly, preload, timeScale, completed]);

  const translateY = fly.interpolate({ inputRange: [0, 1], outputRange: [140, 0] });
  const scale = fly.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] });
  const burst = fly.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  const slot = Math.max(0, completed - 1);
  return (
    <View testID={testID} collapsable={false} style={{ flex: 1, backgroundColor: theme.colors.bg, alignItems: 'center', justifyContent: 'center' }}>
      <SceneBackground scene="play" />
      <Animated.View pointerEvents="none" style={{ position: 'absolute', opacity: fly, transform: [{ scale: burst }], width: 460, height: 240 }}>
        {BURST.map(([left, top, size, color], i) => (
          <View key={i} style={{ position: 'absolute', left, top }}>
            <SparkleIcon size={size} color={color} />
          </View>
        ))}
      </Animated.View>
      <View>
        <LessonStars total={total} completed={slot} size={BIG_STAR} />
        <Animated.View
          testID="transition-star"
          style={{ position: 'absolute', top: 0, left: (BIG_STAR + STAR_GAP) * slot, transform: [{ translateY }, { scale }], opacity: fly }}
        >
          <StarIcon size={BIG_STAR} filled />
        </Animated.View>
      </View>
    </View>
  );
}

const BIG_STAR = 96;
const STAR_GAP = 8;
/** Tia lấp lánh quanh hàng sao: [trái, trên, cỡ, màu]. */
const BURST: [number, number, number, string][] = [
  [20, 36, 30, '#FFB703'], [96, 4, 20, '#2EC4B6'], [214, 0, 26, '#FF9F1C'], [340, 10, 22, '#9B5DE5'], [412, 52, 30, '#FFB703'],
  [8, 156, 22, '#2EC4B6'], [120, 204, 28, '#FF9F1C'], [300, 208, 20, '#FFB703'], [420, 160, 24, '#E71D36'],
];
