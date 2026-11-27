import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { LearningItem } from '../../../core/content/schema';
import { ContentLabel, theme } from '../../../core/ui-kit';
import { ItemSprite } from '../ItemSprite';

/** Sàn cỡ chữ cái/số in trên vật của game nhiều vật (hiến pháp I). */
export const MIN_GLYPH_SP = 40;

export const isGlyph = (it: LearningItem) => it.kind === 'letter' || it.kind === 'number';

/** Mặt học của một vật: chữ cái/số hiện chữ lớn; từ và câu hiện hình. `card` = đặt trên thẻ trắng. */
export function Face({ item, size, width = size, card = true, highlight }: { item: LearningItem; size: number; width?: number; card?: boolean; highlight?: boolean }) {
  if (!isGlyph(item)) return <ItemSprite item={item} size={size} bare={!card} />;
  // Chữ cái hiện cả hoa lẫn thường ("A a") nên cần cỡ nhỏ hơn số để vừa thẻ.
  const fontSize = Math.max(MIN_GLYPH_SP, Math.round(size * (item.kind === 'letter' ? 0.44 : 0.66)));
  return (
    <View style={[styles.glyph, card && styles.card, { width, height: size }]}>
      <ContentLabel item={item} bare highlight={highlight} style={{ fontSize, lineHeight: Math.round(fontSize * 1.25) }} />
    </View>
  );
}

const styles = StyleSheet.create({
  glyph: { alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: theme.colors.white, borderRadius: theme.radius, elevation: 5 },
});
