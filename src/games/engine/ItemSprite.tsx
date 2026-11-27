import React from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { assets } from '../../core/content';
import type { LearningItem } from '../../core/content/schema';
import { theme } from '../../core/ui-kit';

/** Ảnh một mục học, viền/bóng tách nền; vật tối thiểu 140dp. */
export function ItemSprite({
  item, size = theme.touch.object, style, bare,
}: {
  item: LearningItem;
  size?: number;
  style?: StyleProp<ViewStyle>;
  /** Chỉ vẽ ảnh (không nền/viền/bóng): dùng khi mờ hoặc nằm trong khung khác, tránh ô vuông trắng. */
  bare?: boolean;
}) {
  const src = assets.image(item.image);
  return (
    <View style={[bare ? styles.bare : styles.frame, { width: size, height: size }, style]}>
      {src !== undefined && <Image source={src} style={{ width: size - 16, height: size - 16 }} resizeMode="contain" />}
    </View>
  );
}

/** Asset thiếu -> bỏ qua vật đó (không crash); báo log cục bộ. */
export function playableItems(items: LearningItem[]): LearningItem[] {
  return items.filter((it) => {
    const ok = assets.image(it.image) !== undefined;
    if (!ok) console.warn('[content] thiếu ảnh, bỏ qua vật:', it.id);
    return ok;
  });
}

export const itemSpriteBareStyle = { alignItems: 'center', justifyContent: 'center' } as const;

const styles = StyleSheet.create({
  bare: itemSpriteBareStyle,
  frame: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius,
    borderWidth: 4,
    borderColor: theme.colors.white,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});
