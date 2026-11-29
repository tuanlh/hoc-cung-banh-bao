import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { AudioManager } from '../../../core/audio';
import { assets, content } from '../../../core/content';
import { InlineArrow } from '../../../core/guidance';
import { progress, useProgress } from '../../../core/progress';
import { BigTouchable, NavCorner, PagedChoices, SceneBackground, SparkleIcon, StarIcon, PAGE_SIZE, choiceSizeFor, pageItems, theme, usePaging, useScreenMetrics } from '../../../core/ui-kit';

import { CallTile, hasCallTile, useCallTileEnabled } from './CallTile';
import { armAutoAdvance, clearAutoAdvance, recallTopicPage, rememberTopicPage } from './pageMemory';
import { useAutoAdvance } from './useAutoAdvance';

export const TOPIC_UNLOCK_MS = 1000;

type MapLesson = ReturnType<typeof content.lesson>;

/** Cỡ ô bài. */
export function topicCardSize(metrics: ReturnType<typeof useScreenMetrics>): number {
  return choiceSizeFor(metrics, 240);
}

/** Phần tử cuối danh sách: thẻ gọi cô (không phải bài học). */
export type CallEntry = { kind: 'call'; id: string };
export type MapEntry = MapLesson | CallEntry;

/** Tỉ lệ cỡ ô review so với ô thường (1 = cùng cỡ, các thẻ cân xứng khi chung hàng/trang). */
export const REVIEW_SCALE = 1;

/**
 * Danh sách ô trên bản đồ: bài thường rồi nối tiếp ô review như mọi thẻ khác (không đệm `null`, không trang riêng).
 * Quyết định người dùng 2026-11-20 (thay D10 cũ).
 */
export function buildMapItems(lessons: MapLesson[]): MapLesson[] {
  return [...lessons.filter((l) => l.kind !== 'review'), ...lessons.filter((l) => l.kind === 'review')];
}

/** Mọi bài trên trang đều đủ 3 sao (ô gọi cô không phải bài). Trang không có bài nào thì không tính là xong. */
export function isPageDone(items: MapEntry[], page: number, lessons: Record<string, { bestStars?: number } | undefined>): boolean {
  const onPage = pageItems(items, page).filter((l) => l.kind !== 'call');
  return onPage.length > 0 && onPage.every((l) => (lessons[l.id]?.bestStars ?? 0) >= 3);
}

/** Đoạn của thẻ thứ `slot` (0–2) trong nhịp sóng: to lên rồi về cỡ thường; hai đầu nhịp luôn là cỡ thường. */
export function waveScale(wave: Animated.Value, slot: number) {
  const from = 0.05 + slot * 0.22;
  return wave.interpolate({ inputRange: [0, from, from + 0.18, from + 0.4, 1], outputRange: [1, 1, 1.4, 1, 1] });
}

/** 0–3 sao theo bestStars (chỉ biểu tượng). `scale`: nhịp khoe sao của trang vừa xong. */
function LessonStarsRow({ stars, scale }: { stars: number; scale?: Animated.AnimatedInterpolation<number> }) {
  return (
    // key: hết nhún thì dựng lại hàng sao, không để sót phép phóng native trên view cũ.
    <Animated.View key={scale ? 'wave' : 'rest'} testID="lesson-stars-row" style={[styles.stars, scale ? { transform: [{ scale }] } : null]}>
      {[0, 1, 2].map((i) => (
        <StarIcon key={i} size={36} filled={i < stars} />
      ))}
    </Animated.View>
  );
}

/** Vòng sáng nhịp thở quanh bài học gợi ý tiếp theo (không nhận chạm). */
function SuggestedGlowRing({ size }: { size: number }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    pulse.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1.05] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.95] });
  const ringSize = size + 18;

  return (
    <Animated.View
      pointerEvents="none"
      testID="suggested-glow-ring"
      style={{
        position: 'absolute',
        width: ringSize,
        height: ringSize,
        borderRadius: ringSize / 2,
        borderWidth: 4,
        borderColor: theme.colors.gold,
        backgroundColor: 'rgba(255, 224, 102, 0.24)',
        opacity,
        transform: [{ scale }],
      }}
    />
  );
}

/** Mặt ô review: cúp/rương ở trên + ảnh bìa riêng (nếu bài có `cover`), không thì lưới 2×2 tối đa 4 ảnh mục review. */
function ReviewFace({ lesson, size }: { lesson: MapLesson; size: number }) {
  const chest = assets.image('ui/review-chest') ?? assets.image('ui/trophy');
  const thumbs = lesson.items.slice(0, 4).map((it) => assets.image(it.image ?? it.scene));
  const cell = Math.round(size * 0.28);
  const cover = lesson.cover ? assets.image(lesson.cover) : undefined;
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }} testID="review-face">
      <View pointerEvents="none" style={{ position: 'absolute', top: -2, right: -8 }}>
        <SparkleIcon size={16} color="#FFFDF5" />
      </View>
      {chest !== undefined && <Image source={chest} style={{ width: size * 0.42, height: size * 0.42 }} resizeMode="contain" />}
      {cover !== undefined ? (
        <Image testID="review-cover" source={cover} style={{ width: size * 0.5, height: size * 0.5 }} resizeMode="contain" />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: cell * 2 + 4, justifyContent: 'center' }}>
          {thumbs.map((src, i) => (
            <View key={i} style={{ width: cell, height: cell, margin: 1 }}>
              {src !== undefined && <Image source={src} style={{ width: cell, height: cell }} resizeMode="contain" />}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** Bản đồ bài: 3 bài/trang, bài đã xong có sao, mũi tên chỉ bài gợi ý. */
export function TopicMap({
  topicId, onPlay, onCall, onHome, onBack, suggestedLesson = progress.nextSuggestedLesson(),
}: {
  topicId: string;
  onPlay(lessonId: string): void;
  /** Chạm ô gọi cô (nếu không truyền thì ô không hiện). */
  onCall?(topicId: string): void;
  onHome(): void;
  /** Về Lobby (màn trước); mặc định như onHome. */
  onBack?(): void;
  suggestedLesson?: string;
}) {
  const topic = content.topics().find((t) => t.id === topicId)!;
  const lessons = useProgress((s) => s.lessons);
  const metrics = useScreenMetrics();
  const callEnabled = useCallTileEnabled(topicId);
  const d = topicCardSize(metrics);
  // Ô review cùng cỡ ô thường (REVIEW_SCALE = 1), vẫn vừa chiều cao (chừa chỗ hàng sao); ReviewFace giữ nhận diện riêng.
  const reviewSize = Math.max(d, Math.min(Math.round(d * REVIEW_SCALE), metrics.contentHeight - 64));
  // Ô review xếp chung liền mạch sau các bài thường (không đệm, không trang riêng).
  const hasCall = !!onCall && hasCallTile(topicId);
  // Thẻ gọi cô là phần tử cuối (ngay sau review), luôn có khi chủ đề có cuộc gọi; không đủ giờ chơi thì hiện mờ + khoá.
  const items = useMemo<MapEntry[]>(() => {
    const base: MapEntry[] = buildMapItems(topic.lessons.map((id) => content.lesson(id)));
    return hasCall ? [...base, { kind: 'call', id: `call-${topicId}` }] : base;
  }, [topic, topicId, hasCall]);
  const suggestedIndex = items.findIndex((l) => l?.id === suggestedLesson);
  // Trang đã nhớ (quay lại từ bài/cuộc gọi) ưu tiên hơn trang của bài gợi ý.
  const paging = usePaging(items.length, suggestedIndex, recallTopicPage(topicId));
  useEffect(() => {
    rememberTopicPage(topicId, paging.page);
  }, [topicId, paging.page]);
  const auto = useAutoAdvance(topicId, paging, (page) => isPageDone(items, page, useProgress.getState().lessons));
  const skipIntro = useRef(auto.planned).current;

  // Chạm bài đầu tiên: khoá các bài khác/nút trang tiếp/nút nhà (không nhận chạm, không hiệu ứng nhấn).
  const [locked, setLocked] = useState(false);
  const lockedRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  // Đọc tên chủ đề (EN) rồi lời giới thiệu (VI) ngay khi vào; bé vẫn chọn bài được trong lúc đọc.
  // Mỗi lượt intro có số riêng; stopIntro tăng số -> chuỗi cũ biết mình đã bị huỷ, kể cả khi effect chạy lại
  // (StrictMode/đổi topic) — cờ boolean dùng chung sẽ bị lượt mới đặt lại false và chuỗi cũ phát tiếp.
  const introRun = useRef(0);
  const introActive = useRef(false);
  const stopIntro = useCallback(() => {
    introRun.current += 1;
    if (introActive.current) {
      introActive.current = false;
      AudioManager.stopVoice();
    }
  }, []);
  useEffect(() => {
    // Quay về để khoe trang vừa xong rồi lật: bé đang ở sẵn trong chủ đề, không đọc lại lời giới thiệu.
    if (skipIntro) return undefined;
    const run = ++introRun.current;
    const live = () => introRun.current === run;
    introActive.current = true;
    (async () => {
      try {
        await AudioManager.play(topic.nameVoiceEn, { interrupt: true });
        if (!live()) return;
        await AudioManager.play(topic.introVoice);
      } catch {
        // audio lỗi: bỏ qua, không ảnh hưởng chọn bài
      }
      if (live()) introActive.current = false;
    })();
    return stopIntro; // rời màn (Back/Home) thì dừng intro; không đụng audio của màn kế khi intro đã xong
  }, [topic, stopIntro, skipIntro]);

  const play = (id: string) => {
    if (lockedRef.current || auto.slidingRef.current) return;
    auto.cancel();
    armAutoAdvance(topicId, { page: paging.page, wasComplete: isPageDone(items, paging.page, useProgress.getState().lessons) });
    lockedRef.current = true;
    setLocked(true);
    stopIntro(); // dừng intro TRƯỚC khi Game phát lời của nó
    onPlay(id);
    timer.current = setTimeout(() => {
      lockedRef.current = false;
      if (alive.current) setLocked(false);
    }, TOPIC_UNLOCK_MS);
  };

  const callOnce = (id: string) => {
    if (lockedRef.current || auto.slidingRef.current || !onCall) return;
    auto.cancel();
    clearAutoAdvance(topicId);
    lockedRef.current = true;
    setLocked(true);
    stopIntro();
    onCall(id);
    timer.current = setTimeout(() => {
      lockedRef.current = false;
      if (alive.current) setLocked(false);
    }, TOPIC_UNLOCK_MS);
  };

  return (
    // Ngón bé vừa đặt xuống là bỏ lượt tự lật: không rút thẻ khỏi dưới ngón tay đang giữ.
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]} testID="topic-map" onTouchStart={auto.cancel}>
      {/* Đồng cỏ nhuộm nhẹ theo màu chủ đề: mỗi chủ đề có sắc riêng. */}
      <SceneBackground scene="meadow" tint={topic.color} tintOpacity={0.28} />
      <PagedChoices
        items={items}
        paging={paging}
        disabled={locked || auto.isSliding}
        onSwipeStart={auto.cancel}
        renderItem={(lesson, index) => {
          const starScale =
            auto.wavePage !== undefined && Math.floor(index / PAGE_SIZE) === auto.wavePage ? waveScale(auto.wave, index % PAGE_SIZE) : undefined;
          if (lesson.kind === 'call') {
            return (
              <View style={styles.cell} testID="call-card">
                <CallTile topicId={topicId} size={reviewSize} disabled={locked} enabled={callEnabled} onCall={(id) => callOnce(id)} />
              </View>
            );
          }
          const stars = lessons[lesson.id]?.bestStars ?? 0;
          const isSuggested = lesson.id === suggestedLesson;
          if (lesson.kind === 'review') {
            return (
              <View style={styles.cell}>
                <InlineArrow visible={isSuggested} />
                <View style={{ width: reviewSize, height: reviewSize, alignItems: 'center', justifyContent: 'center' }}>
                  {isSuggested && <SuggestedGlowRing size={reviewSize} />}
                  <BigTouchable
                    testID={`lesson-${lesson.id}`}
                    disabled={locked}
                    onPress={() => play(lesson.id)}
                    style={[
                      styles.island,
                      styles.reviewIsland,
                      { width: reviewSize, height: reviewSize, borderRadius: reviewSize / 2, backgroundColor: topic.color },
                    ]}
                  >
                    <ReviewFace lesson={lesson} size={reviewSize} />
                  </BigTouchable>
                </View>
                <LessonStarsRow stars={stars} scale={starScale} />
              </View>
            );
          }
          const thumb = lesson.thumbnail ? content.item(lesson.thumbnail) : lesson.items[0];
          const cover = lesson.cover ? assets.image(lesson.cover) : undefined;
          const img = cover ?? (thumb?.image ? assets.image(thumb.image) : undefined);
          return (
            <View style={styles.cell}>
              <InlineArrow visible={isSuggested} />
              <View style={{ width: d, height: d, alignItems: 'center', justifyContent: 'center' }}>
                {isSuggested && <SuggestedGlowRing size={d} />}
                <BigTouchable
                  testID={`lesson-${lesson.id}`}
                  disabled={locked}
                  onPress={() => play(lesson.id)}
                  style={[styles.island, { width: d, height: d, borderRadius: d / 2, backgroundColor: topic.color }]}
                >
                  {img !== undefined && <Image testID={`lesson-image-${lesson.id}`} source={img} style={{ width: d * 0.7, height: d * 0.7 }} resizeMode="contain" />}
                </BigTouchable>
              </View>
              <LessonStarsRow stars={stars} scale={starScale} />
            </View>
          );
        }}
      />
      <NavCorner disabled={locked} onHome={onHome} onBack={onBack ?? onHome} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cell: { alignItems: 'center', gap: 8 },
  island: {
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 5,
    borderColor: theme.colors.cardBorder,
    ...theme.cardShadow,
  },
  reviewIsland: { borderColor: '#FFD166' },
  stars: { flexDirection: 'row', gap: 4 },
});
