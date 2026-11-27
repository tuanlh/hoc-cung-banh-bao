import React, { useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { AudioManager } from '../../../core/audio';
import { assets, content } from '../../../core/content';
import { useProgress } from '../../../core/progress';
import { BigTouchable, NavCorner, PagedChoices, SceneBackground, SparkleIcon, StarIcon, choiceSizeFor, theme, usePaging, useScreenMetrics } from '../../../core/ui-kit';

/** Album sticker: 3 sticker/trang; ô chưa có mờ; chạm sticker đọc tên EN. */
export function StickerAlbum({ onHome, onBack }: { onHome(): void; onBack?(): void }) {
  const owned = useProgress((s) => s.stickers);
  const metrics = useScreenMetrics();
  const d = choiceSizeFor(metrics, 240);
  const all = useMemo(
    () => content.orderedLessonIds().map((l) => content.lesson(l).reward).map((id) => content.sticker(id)),
    [],
  );
  const paging = usePaging(all.length);
  return (
    <View style={styles.root} testID="sticker-album">
      <SceneBackground scene="meadow" tint="#FFF4D6" tintOpacity={0.35} />
      <PagedChoices
        items={all}
        paging={paging}
        renderItem={(s) => {
          const has = owned.includes(s.id);
          const img = assets.image(s.image);
          return (
            <BigTouchable
              testID={`sticker-${s.id}`}
              style={[
                styles.slot,
                {
                  width: d,
                  height: d,
                  opacity: has ? 1 : 0.25,
                  borderColor: has ? '#FFD166' : 'rgba(255,255,255,0.75)',
                },
              ]}
              onPress={() => has && AudioManager.play(content.item(s.itemId).audioEn, { interrupt: true })}
            >
              <View
                pointerEvents="none"
                style={{
                  width: d * 0.8,
                  height: d * 0.8,
                  borderRadius: d * 0.4,
                  backgroundColor: has ? '#FFF5D6' : 'rgba(58,46,31,0.05)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {img !== undefined && <Image source={img} style={{ width: d * 0.72, height: d * 0.72 }} resizeMode="contain" />}
              </View>
              {has && (
                <>
                  <View pointerEvents="none" style={{ position: 'absolute', top: 10, right: 10 }}>
                    <StarIcon size={24} filled />
                  </View>
                  <View pointerEvents="none" style={{ position: 'absolute', bottom: 12, left: 12 }}>
                    <SparkleIcon size={14} color={theme.colors.gold} />
                  </View>
                </>
              )}
            </BigTouchable>
          );
        }}
      />
      <NavCorner onHome={onHome} onBack={onBack ?? onHome} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bg, overflow: 'hidden' },
  slot: {
    width: 240,
    height: 240,
    backgroundColor: '#FFFDF7',
    borderRadius: 36,
    borderWidth: 5,
    ...theme.cardShadow,
  },
});
