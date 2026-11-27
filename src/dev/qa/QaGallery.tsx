import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QA_PROGRESS, type QaLaunch } from '../../core/qa';
import { firstLessonOfGame } from './launch';

const GAMES = ['tap-to-hear', 'find-it', 'count', 'drag-match', 'pop-balloons', 'talk-scene'];

/** Thư viện màn hình QA: mỗi nút phát lại một cấu hình deep link tương ứng (chỉ dev/E2E). */
export function QaGallery({ onLaunch }: { onLaunch(partial: Partial<QaLaunch> & { screen: QaLaunch['screen'] }): void }) {
  const btn = (id: string, label: string, onPress: () => void) => (
    <Pressable key={id} testID={`qa-${id}`} onPress={onPress} style={styles.btn}>
      <Text style={styles.txt}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={styles.root} testID="qa-gallery">
      <ScrollView contentContainerStyle={styles.wrap}>
        {btn('lobby', 'Lobby', () => onLaunch({ screen: 'lobby' }))}
        {btn('rest', 'Rest', () => onLaunch({ screen: 'rest' }))}
        {btn('transition', 'Transition', () => onLaunch({ screen: 'transition' }))}
        {btn('review', 'Review', () => onLaunch({ screen: 'review' }))}
        {GAMES.map((g) => btn(`game-${g}`, g, () => onLaunch({ screen: 'game', game: g })))}
        {GAMES.map((g) => {
          const id = firstLessonOfGame(g);
          return id ? btn(`celebration-${g}`, `Celebration (${g})`, () => onLaunch({ screen: 'celebration', lesson: id })) : null;
        })}
        {QA_PROGRESS.map((p) => btn(`progress-${p}`, `Tiến độ: ${p}`, () => onLaunch({ screen: 'lobby', progress: p })))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill as object, backgroundColor: '#FFF8E7' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 16 },
  btn: { minWidth: 160, minHeight: 56, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 12, backgroundColor: '#FF9F1C' },
  txt: { fontSize: 18, fontWeight: '700', color: '#3A2A00' },
});
