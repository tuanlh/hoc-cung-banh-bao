import { takeLessonResult } from '../../lesson/lessonResult';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { AudioManager } from '../../../core/audio';
import { assets, content } from '../../../core/content';
import { progress } from '../../../core/progress';
import { qaEvent } from '../../../core/qa';
import { ArrowRightIcon, BigTouchable, NavCorner, SceneBackground, StarIcon, theme, useScreenMetrics } from '../../../core/ui-kit';
import { lessonEndExtensions, type LessonEndExtension } from '../../../extensions/lessonEnd';

const CONFETTI_COLORS = ['#FF9F1C', '#2EC4B6', '#E71D36', '#FFD166', '#9B5DE5'];

function Confetti({ fall }: { fall: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 32 }, (_, i) => ({
        i, left: (i * 41) % 100, delay: (i % 8) * 150, color: CONFETTI_COLORS[i % 5],
        // Giấy màu nhiều dáng (dải, vuông, tròn), vừa rơi vừa xoay và đảo ngang cho tự nhiên.
        w: [12, 14, 16][i % 3], h: [22, 14, 16][i % 3], round: i % 3 === 2, spin: (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 90), sway: ((i % 5) - 2) * 18,
      })),
    [],
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p) => (
        <Piece key={p.i} {...p} fall={fall} />
      ))}
    </View>
  );
}
function Piece({ left, delay, color, fall, w, h, round, spin, sway }: {
  left: number; delay: number; color: string; fall: number; w: number; h: number; round: boolean; spin: number; sway: number;
}) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([Animated.delay(delay), Animated.timing(t, { toValue: 1, duration: 2600, useNativeDriver: true }), Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true })]),
    );
    a.start();
    return () => a.stop();
  }, [t, delay]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [-40, fall] });
  const translateX = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, sway, 0] });
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${spin}deg`] });
  return (
    <Animated.View
      style={{ position: 'absolute', left: `${left}%`, width: w, height: h, backgroundColor: color, borderRadius: round ? w / 2 : 4, transform: [{ translateY }, { translateX }, { rotate }] }}
    />
  );
}

/**
 * Màn ăn mừng: trao sao/sticker (progress.completeLesson), pháo giấy, nút tiếp lớn.
 * Sau đó chạy lessonEndExtensions (Phase 1: rỗng).
 */
export function Celebration({ lessonId, onDone, onHome }: { lessonId: string; onDone(): void; onHome?(): void }) {
  const lesson = useMemo(() => content.lesson(lessonId), [lessonId]);
  const [newSticker, setNewSticker] = useState<string | undefined>();
  // Chốt extension lúc bé bấm: đang chạy thì không bị gỡ dù isAvailable đổi (vd hết giờ giữa cuộc gọi).
  const [active, setActive] = useState<LessonEndExtension | undefined>();
  const [stars, setStars] = useState(3);
  const [trophy, setTrophy] = useState(false);
  const recorded = useRef(false);
  const metrics = useScreenMetrics();

  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    qaEvent('lesson_end', { lessonId });
    // Bài 3 game: LessonPlayer đã lưu từng game; chỉ đọc kết quả. Bài cũ (1 game): trao thưởng tại đây.
    const res = takeLessonResult(lessonId);
    setNewSticker(res ? res.newSticker : progress.completeLesson(lessonId).newSticker);
    if (res) setStars(res.stars);
    if (res?.topicCompleted) setTrophy(true);
    AudioManager.stopVoice();
    void AudioManager.play(res?.topicCompleted ? 'sfx/trophy-fanfare' : 'sfx/celebrate', { channel: 'sfx' });
  }, [lessonId]);

  if (active) return <active.Component lesson={lesson} onDone={onDone} />;
  // Xét điều kiện đúng lúc bấm (giờ chơi trôi mà màn này không render lại).
  const next = () => {
    const extension = lessonEndExtensions.find((e) => e.isAvailable(lesson));
    if (extension) setActive(extension);
    else onDone();
  };

  const sticker = newSticker ? content.sticker(newSticker) : undefined;
  const stickerImg = sticker ? assets.image(sticker.image) : undefined;
  const starSize = Math.round(Math.min(metrics.height * 0.28, metrics.width * 0.12));
  const stickerSize = Math.round(Math.min(metrics.height * 0.38, metrics.width * 0.18));
  const nextSize = Math.round(Math.max(140, Math.min(160, metrics.height * 0.22)));
  // Cột cao bằng vùng nội dung của màn (trừ lề) và căn giữa; bù thêm phía trên cho NavCorner để cụm nằm giữa màn thật.
  const colH = Math.max(0, metrics.height - metrics.margin.top - metrics.margin.bottom);
  const colStyle = { height: colH };
  return (
    <View style={[styles.root, { paddingHorizontal: metrics.margin.left, paddingTop: metrics.margin.top, paddingBottom: metrics.margin.bottom }]} testID="celebration">
      <SceneBackground scene="play" />
      <Confetti fall={metrics.height + 40} />
      <NavCorner onBack={onDone} onHome={onHome} />
      {/* Cột đệm bằng cột nút tiếp để sao và phần thưởng nằm chính giữa màn. */}
      <View style={[styles.nextCol, colStyle]} pointerEvents="none" />
      <View style={[styles.center, colStyle]}>
        <View style={styles.stars}>
          {[0, 1, 2].filter((i) => i < stars).map((i) => (
            <PopStar key={i} index={i} size={starSize} />
          ))}
        </View>
        <View style={styles.rewards}>
        {trophy && <BigTrophy size={Math.round(Math.min(metrics.height * 0.38, metrics.width * 0.18))} />}
        {sticker && (
          <View testID="new-sticker" style={[styles.sticker, { padding: 12, borderRadius: stickerSize / 4 + 8 }]}>
            {stickerImg !== undefined && <Image source={stickerImg} style={{ width: stickerSize, height: stickerSize }} resizeMode="contain" />}
          </View>
        )}
        </View>
      </View>
      <View style={[styles.nextCol, colStyle]}>
        <BigTouchable primary testID="celebration-next" style={{ width: nextSize, height: nextSize, backgroundColor: theme.colors.primary }} onPress={next}>
          <ArrowRightIcon size={Math.round(nextSize * 0.5)} />
        </BigTouchable>
      </View>
    </View>
  );
}

/** Cúp lớn bay lên (về thẻ chủ đề) khi vừa hoàn thành chủ đề; chỉ là hình, không chữ. */
function BigTrophy({ size }: { size: number }) {
  const y = useRef(new Animated.Value(0)).current;
  const src = assets.image('ui/trophy');
  useEffect(() => {
    const a = Animated.sequence([
      Animated.delay(900),
      Animated.timing(y, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]);
    a.start();
    return () => a.stop();
  }, [y]);
  const translateY = y.interpolate({ inputRange: [0, 1], outputRange: [0, -14] });
  const scale = y.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] });
  if (src === undefined) return null;
  return (
    <Animated.View testID="celebration-trophy" style={{ transform: [{ translateY }, { scale }] }}>
      <Image source={src} style={{ width: size, height: size }} resizeMode="contain" />
    </Animated.View>
  );
}

/** Sao nảy lên lần lượt (spring), rồi đập nhẹ liên tục. */
function PopStar({ index, size }: { index: number; size: number }) {
  const s = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.sequence([
      Animated.delay(300 + index * 250),
      Animated.spring(s, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
      Animated.loop(Animated.sequence([
        Animated.timing(s, { toValue: 1.1, duration: 700, useNativeDriver: true }),
        Animated.timing(s, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])),
    ]);
    a.start();
    return () => a.stop();
  }, [s, index]);
  // Sao giữa to hơn một chút, nằm cao hơn.
  const mid = index === 1;
  return (
    <Animated.View style={{ transform: [{ translateY: mid ? -12 : 8 }, { scale: s }] }}>
      <StarIcon size={mid ? Math.round(size * 1.25) : size} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // flexShrink: lề theo cỡ màn; thiếu nó, Yoga giữ chiều cao theo lề cũ khi cửa sổ thấp đi.
  root: { flex: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.bg, gap: 16 },
  center: { flex: 7, alignItems: 'center', justifyContent: 'center', gap: 16 },
  rewards: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 32 },
  stars: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sticker: { backgroundColor: theme.colors.white, borderWidth: 6, borderColor: '#FFD166', elevation: 10, shadowColor: '#FFD166', shadowOpacity: 0.9, shadowRadius: 16, shadowOffset: { width: 0, height: 0 } },
  nextCol: { flex: 2, alignItems: 'center', justifyContent: 'center' },
});
