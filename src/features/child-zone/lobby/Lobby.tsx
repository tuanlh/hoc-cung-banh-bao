import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { assets, content, type ResolvedTopic } from '../../../core/content';
import { InlineArrow } from '../../../core/guidance';
import { isTopicCompleted, progress, useProgress } from '../../../core/progress';
import { AlbumIcon, BigTouchable, PagedChoices, SceneBackground, SparkleIcon, StarIcon, theme, usePaging, useScreenMetrics } from '../../../core/ui-kit';
import { ParentButton } from '../ParentButton';
import { TROPHY_RIGHT, TROPHY_TOP, cardLayout, lobbyLayout } from './geometry';

type Card = { kind: 'topic'; topic: ResolvedTopic } | { kind: 'album' };

/** Chủ đề chứa bài gợi ý tiếp theo (undefined nếu chưa có nội dung). */
export function suggestedTopicId(): string | undefined {
  const id = progress.nextSuggestedLesson();
  return id ? content.lesson(id).topicId : undefined;
}

export function buildCards(topics: ResolvedTopic[]): Card[] {
  return [...topics.map((topic) => ({ kind: 'topic' as const, topic })), { kind: 'album' as const }];
}

/** Sau khi chuyển cảnh mới mở khoá lại nút ở Lobby (phòng khi Lobby còn nằm dưới trong stack). */
export const UNLOCK_AFTER_NAV_MS = 1000;

/** Cúp chủ đề ở góc thẻ: mờ (≈ 35%) khi chưa xong, sáng + lấp lánh khi đã hoàn thành chủ đề (FR-034). Chỉ biểu tượng. */
export const TROPHY_DIM_OPACITY = 0.35;
export function Trophy({ lit, topicId, size }: { lit: boolean; topicId: string; size: number }) {
  const src = assets.image('ui/trophy');
  const twinkle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!lit) return undefined;
    twinkle.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, { toValue: 1, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(twinkle, { toValue: 0, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [lit, twinkle]);

  const starScale = twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.18] });
  const starOpacity = twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] });

  return (
    <View pointerEvents="none" style={styles.done} testID={lit ? `topic-trophy-lit-${topicId}` : `topic-trophy-dim-${topicId}`}>
      {lit && (
        <View
          style={{
            position: 'absolute',
            width: size * 1.15,
            height: size * 1.15,
            borderRadius: size * 0.6,
            left: -size * 0.075,
            top: -size * 0.075,
            backgroundColor: 'rgba(255, 224, 102, 0.42)',
          }}
        />
      )}
      {src !== undefined && (
        <Image
          source={src}
          style={{ width: size, height: size, opacity: lit ? 1 : TROPHY_DIM_OPACITY, tintColor: lit ? undefined : '#9E9E9E' }}
          resizeMode="contain"
        />
      )}
      {lit && (
        <>
          <Animated.View style={{ position: 'absolute', top: -4, left: -6, opacity: starOpacity, transform: [{ scale: starScale }] }}>
            <StarIcon size={Math.round(size * 0.4)} filled />
          </Animated.View>
          <Animated.View style={{ position: 'absolute', top: 2, right: -8, opacity: starOpacity, transform: [{ scale: starScale }] }}>
            <StarIcon size={Math.round(size * 0.3)} filled />
          </Animated.View>
        </>
      )}
    </View>
  );
}

/** Chấm tiến độ nhỏ ở góc trên trái thẻ chủ đề (0 chữ, không nhận chạm). */
function TopicProgressDots({
  lessonIds,
  lessons,
  topicId,
}: {
  lessonIds: string[];
  lessons: Record<string, { completedCount: number; bestStars: number } | undefined>;
  topicId: string;
}) {
  return (
    <View pointerEvents="none" testID={`topic-progress-${topicId}`} style={styles.progressPill}>
      {lessonIds.map((id) => {
        const entry = lessons[id];
        const stars = entry?.bestStars ?? 0;
        const done = (entry?.completedCount ?? 0) > 0 || stars > 0;
        const dotStyle = stars >= 3 ? styles.dotMastered : done ? styles.dotDone : styles.dotPending;
        return <View key={id} style={[styles.progressDot, dotStyle]} />;
      })}
    </View>
  );
}

export function Lobby({
  onOpenTopic, onOpenAlbum, onOpenParent, suggestedTopic = suggestedTopicId(),
}: {
  onOpenTopic(topicId: string): void;
  onOpenAlbum(): void;
  onOpenParent(): void;
  suggestedTopic?: string;
}) {
  const cards = useMemo(() => buildCards(content.topics()), []);
  const metrics = useScreenMetrics();
  const L = lobbyLayout(metrics);
  const w = L.w;
  const cl = cardLayout(w);
  const suggestedIndex = cards.findIndex((c) => c.kind === 'topic' && c.topic.id === suggestedTopic);
  const paging = usePaging(cards.length, suggestedIndex);
  const lessons = useProgress((s) => s.lessons);

  // Khoá toàn bộ nút ngay khi bé chạm chủ đề/album đầu tiên: nút khác không nhận chạm, không có hiệu ứng nhấn.
  const [locked, setLocked] = useState(false);
  const lockedRef = useRef(false);
  const alive = useRef(true);
  const unlockTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (unlockTimer.current) clearTimeout(unlockTimer.current);
    };
  }, []);
  const lock = () => {
    lockedRef.current = true;
    setLocked(true);
  };
  const unlock = useCallback(() => {
    lockedRef.current = false;
    if (alive.current) setLocked(false);
  }, []);
  /** Mở khoá sau khi đã chuyển cảnh (màn mới phủ lên) — tránh chạm nhầm trong lúc chuyển. */
  const unlockSoon = () => {
    unlockTimer.current = setTimeout(unlock, UNLOCK_AFTER_NAV_MS);
  };

  /** Chuyển sang Topic ngay; tên + lời giới thiệu chủ đề do TopicMap phát khi mount. */
  const openTopic = (t: ResolvedTopic) => {
    if (lockedRef.current) return;
    lock();
    onOpenTopic(t.id);
    unlockSoon();
  };
  const openAlbum = () => {
    if (lockedRef.current) return;
    lock();
    onOpenAlbum();
    unlockSoon();
  };

  return (
    <View style={styles.root} testID="lobby">
      <SceneBackground scene="meadow" />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: L.region.top, bottom: metrics.margin.bottom }}>
        <PagedChoices
          items={cards}
          paging={paging}
          disabled={locked}
          renderItem={(card) =>
            card.kind === 'topic' ? (
              <View style={styles.cell}>
                {/* Mũi tên gợi ý nằm tuyệt đối phía trên thẻ: không làm cell cao hơn nên thẻ luôn thẳng hàng. */}
                <View pointerEvents="none" style={styles.hint}>
                  <InlineArrow visible={card.topic.id === suggestedTopic} />
                </View>
                <BigTouchable
                  testID={`topic-${card.topic.id}`}
                  disabled={locked}
                  onPress={() => openTopic(card.topic)}
                  style={[styles.card, { width: w, height: cl.h, backgroundColor: card.topic.color }]}
                >
                  <TopicProgressDots lessonIds={card.topic.lessons} lessons={lessons} topicId={card.topic.id} />
                  {assets.image(card.topic.icon) !== undefined && (
                    <Image
                      source={assets.image(card.topic.icon)}
                      style={{ position: 'absolute', left: cl.icon.x, top: cl.icon.y, width: cl.icon.width, height: cl.icon.height }}
                      resizeMode="contain"
                    />
                  )}
                  <Trophy lit={isTopicCompleted(card.topic, lessons)} topicId={card.topic.id} size={cl.trophy.width} />
                </BigTouchable>
              </View>
            ) : (
              <View style={styles.cell}>
                <BigTouchable testID="album-card" disabled={locked} onPress={openAlbum} style={[styles.card, { width: w, height: cl.h, backgroundColor: '#FFD166' }]}>
                  <View pointerEvents="none" style={{ position: 'absolute', top: 10, right: 12 }}>
                    <SparkleIcon size={18} color="#FFFDF5" />
                  </View>
                  <View pointerEvents="none" style={{ position: 'absolute', bottom: 14, left: 12 }}>
                    <SparkleIcon size={14} color="#FFFDF5" />
                  </View>
                  <AlbumIcon size={Math.round(cl.w * 0.7)} />
                </BigTouchable>
              </View>
            )
          }
        />
      </View>
      <ParentButton onOpen={onOpenParent} disabled={locked} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  done: { position: 'absolute', top: TROPHY_TOP, right: TROPHY_RIGHT },
  hint: { position: 'absolute', top: -56, left: 0, right: 0 },
  cell: { alignItems: 'center' },
  card: {
    width: 260,
    height: 300,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: theme.colors.cardBorder,
    ...theme.cardShadow,
  },
  progressPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  progressDot: { width: 5, height: 5, borderRadius: 2.5 },
  dotMastered: { backgroundColor: '#FFB703' },
  dotDone: { backgroundColor: '#69DB7C' },
  dotPending: { backgroundColor: 'rgba(58, 46, 31, 0.2)' },
});
