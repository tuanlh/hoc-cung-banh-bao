import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { content } from '../../../core/content';
import { isItemMastered, needsReview, reviewPriorityScore, useProgress, type ItemMastery } from '../../../core/progress';
import { theme } from '../../../core/ui-kit';

export interface ReviewItemSummary {
  id: string;
  en: string;
  vi?: string;
  wrongCount: number;
  exposures: number;
}

export interface MasterySummary {
  practicedCount: number;
  masteredCount: number;
  learningCount: number;
  reviewItems: ReviewItemSummary[];
}

export const MAX_REVIEW_CHIPS = 8;

/** Tổng hợp tiến độ cho phụ huynh. */
export function summarize(
  lessons: Record<string, { completedCount: number }>,
  stickers: string[],
  dailyMinutes: Record<string, number>,
  totalLessons: number,
  today = new Date().toISOString().slice(0, 10),
) {
  const done = Object.values(lessons).filter((l) => l.completedCount > 0).length;
  const plays = Object.values(lessons).reduce((a, l) => a + l.completedCount, 0);
  return { done, totalLessons, plays, stickers: stickers.length, todayMinutes: dailyMinutes[today] ?? 0 };
}

/** Tổng hợp mức độ vững từ vựng và danh sách từ bé cần ôn thêm cho phụ huynh. */
export function summarizeMastery(
  itemMastery: Record<string, ItemMastery | undefined> = {},
  resolveItem?: (id: string) => { id: string; en: string; vi?: string } | undefined,
  nowMs = Date.now(),
): MasterySummary {
  let practicedCount = 0;
  let masteredCount = 0;
  const reviewCandidates: { item: ReviewItemSummary; score: number }[] = [];

  for (const [id, m] of Object.entries(itemMastery)) {
    if (!m || m.exposures <= 0) continue;
    practicedCount += 1;
    if (isItemMastered(m)) {
      masteredCount += 1;
    } else if (needsReview(m)) {
      const resolved = resolveItem?.(id);
      reviewCandidates.push({
        item: {
          id,
          en: resolved?.en ?? id,
          vi: resolved?.vi,
          wrongCount: m.wrongCount,
          exposures: m.exposures,
        },
        score: reviewPriorityScore(m, nowMs),
      });
    }
  }

  reviewCandidates.sort((a, b) => b.score - a.score);
  return {
    practicedCount,
    masteredCount,
    learningCount: Math.max(0, practicedCount - masteredCount - reviewCandidates.length),
    reviewItems: reviewCandidates.map((c) => c.item),
  };
}

const safeResolveItem = (id: string) => {
  try {
    return typeof content.item === 'function' ? content.item(id) : undefined;
  } catch {
    return undefined;
  }
};

export function ParentProgress() {
  const { lessons, stickers, dailyMinutes, itemMastery, reset } = useProgress();
  const [confirm, setConfirm] = useState(false);
  const total = typeof content.orderedLessonIds === 'function' ? content.orderedLessonIds().length : 0;
  const s = summarize(lessons, stickers, dailyMinutes, total);
  const m = summarizeMastery(itemMastery, safeResolveItem);
  const shownReview = m.reviewItems.slice(0, MAX_REVIEW_CHIPS);
  const extraReview = Math.max(0, m.reviewItems.length - shownReview.length);
  const mins = Math.round(s.todayMinutes * 10) / 10;

  return (
    <View testID="parent-progress" style={{ gap: 8 }}>
      <Text style={styles.h2}>Tiến độ</Text>
      <Text style={styles.p}>Bài đã hoàn thành: {s.done}/{s.totalLessons}</Text>
      <Text style={styles.p}>Số lần chơi xong: {s.plays}</Text>
      <Text style={styles.p}>Sticker: {s.stickers}</Text>
      <Text style={styles.p}>Hôm nay: khoảng {mins} phút</Text>

      <View style={styles.masteryBox} testID="mastery-summary">
        <Text style={styles.masteryTitle}>Từ vựng đã vững: {m.masteredCount}/{m.practicedCount} từ đã luyện</Text>
        {m.practicedCount === 0 ? (
          <Text style={styles.masteryMuted} testID="mastery-empty">Bé chưa có lượt luyện tập từ vựng nào.</Text>
        ) : m.reviewItems.length > 0 ? (
          <View style={styles.reviewSection}>
            <Text style={styles.reviewHeading}>Từ bé cần ôn thêm:</Text>
            <View style={styles.chips} testID="review-chips">
              {shownReview.map((it) => (
                <View key={it.id} style={styles.chip} testID={`review-chip-${it.id}`}>
                  <Text style={styles.chipEn}>{it.en}</Text>
                  {it.vi ? <Text style={styles.chipVi}> ({it.vi})</Text> : null}
                </View>
              ))}
              {extraReview > 0 ? (
                <View style={[styles.chip, styles.chipExtra]}>
                  <Text style={styles.chipVi}>+{extraReview} từ nữa</Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : (
          <Text style={styles.masteryGood} testID="mastery-all-good">Bé đang nhớ tốt các từ đã học.</Text>
        )}
      </View>

      {confirm ? (
        <View style={styles.row}>
          <Text style={styles.p}>Xoá toàn bộ tiến độ? Không thể khôi phục.</Text>
          <Pressable testID="confirm-reset" style={[styles.btn, { backgroundColor: '#D62828' }]} onPress={() => { reset(); setConfirm(false); }}>
            <Text style={styles.btnText}>Xoá</Text>
          </Pressable>
          <Pressable testID="cancel-reset" style={styles.btn} onPress={() => setConfirm(false)}>
            <Text style={styles.btnText}>Huỷ</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable testID="reset-progress" style={styles.btn} onPress={() => setConfirm(true)}>
          <Text style={styles.btnText}>Xoá tiến độ</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 24, fontWeight: '700', color: theme.colors.ink, marginTop: 16 },
  p: { fontSize: 18, color: theme.colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  btn: { alignSelf: 'flex-start', backgroundColor: theme.colors.primary, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 14 },
  btnText: { color: theme.colors.white, fontSize: 18, fontWeight: '700' },
  masteryBox: {
    marginTop: 4, padding: 14, borderRadius: 16, backgroundColor: '#FFFDF5',
    borderWidth: 2, borderColor: '#F3E5C2', gap: 8,
  },
  masteryTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.ink },
  masteryMuted: { fontSize: 16, color: '#6E5E49' },
  masteryGood: { fontSize: 16, fontWeight: '600', color: '#1B7F2A' },
  reviewSection: { gap: 8 },
  reviewHeading: { fontSize: 16, fontWeight: '700', color: '#9C5200' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: 999, backgroundColor: '#FFF1D6', borderWidth: 1, borderColor: '#FFC971',
  },
  chipExtra: { backgroundColor: '#F3ECE0', borderColor: '#D8CCB8' },
  chipEn: { fontSize: 16, fontWeight: '700', color: theme.colors.ink },
  chipVi: { fontSize: 15, color: '#6E5E49' },
});
