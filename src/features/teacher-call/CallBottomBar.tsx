import React, { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useInsets } from './hooks/useInsets';
import { CameraDecoIcon, PhoneIcon } from './icons';

/** Vùng CHẠM ≥120dp (hiến pháp 1.8.0); kích thước HIỂN THỊ 72dp (nhỏ lại 40%, QĐ người dùng 2026-11-21). */
export const END_BUTTON_SIZE = 120;
export const END_BUTTON_VISUAL_SIZE = 72;
const END_RED = '#E5303A';

/** Thanh dưới: đúng MỘT nút KẾT THÚC đỏ ≥120dp, chống chạm đúp; camera chỉ là biểu tượng trang trí. */
export function CallBottomBar({ onEnd, cameraOn = false }: { onEnd(): void; cameraOn?: boolean }) {
  const insets = useInsets();
  const used = useRef(false);
  return (
    <View pointerEvents="box-none" style={[styles.bar, { paddingBottom: Math.max(24, insets.bottom + 24) }]}>
      {cameraOn && (
        <View pointerEvents="none" style={styles.camera}>
          <CameraDecoIcon size={28} />
        </View>
      )}
      <Pressable
        testID="call-end"
        accessibilityRole="button"
        onPress={() => {
          if (used.current) return;
          used.current = true;
          onEnd();
        }}
        style={styles.touch}
      >
        <View testID="call-end-visual" style={styles.end}>
          <PhoneIcon size={36} hangUp />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingTop: 16 },
  camera: { position: 'absolute', left: 16, bottom: 24 },
  touch: { width: END_BUTTON_SIZE, height: END_BUTTON_SIZE, alignItems: 'center', justifyContent: 'center' },
  end: { width: END_BUTTON_VISUAL_SIZE, height: END_BUTTON_VISUAL_SIZE, borderRadius: END_BUTTON_VISUAL_SIZE / 2, backgroundColor: END_RED, alignItems: 'center', justifyContent: 'center' },
});
