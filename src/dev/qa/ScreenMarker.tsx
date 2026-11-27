import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { qaEvent } from '../../core/qa';

/** Chờ màn mount + animation vào màn xong (JS ScreenTransition ~ vài trăm ms) trước khi hiện marker. */
const SETTLE_MS = 500;

/**
 * Marker 1x1 trong suốt, có `accessible` + label nên xuất hiện trong `maestro hierarchy`.
 * Không dùng opacity 0 / importantForAccessibility="no" (sẽ bị loại khỏi cây accessibility).
 * Đổi `id` -> gỡ marker cũ ngay, chờ ổn định rồi gắn marker mới và phát QA_EVT ready.
 */
export function ScreenMarker({ id }: { id: string | undefined }) {
  const [shown, setShown] = useState<string | undefined>(undefined);

  useEffect(() => {
    setShown(undefined);
    if (!id) return undefined;
    const t = setTimeout(() => {
      requestAnimationFrame(() => {
        setShown(id);
        qaEvent('ready', { screen: id.replace(/^screen-/, ''), marker: id });
      });
    }, SETTLE_MS);
    return () => clearTimeout(t);
  }, [id]);

  if (!shown) return null;
  return (
    <View
      testID={shown}
      accessible
      accessibilityLabel={shown}
      collapsable={false}
      pointerEvents="none"
      style={styles.marker}
    />
  );
}

const styles = StyleSheet.create({
  marker: { position: 'absolute', top: 0, left: 0, width: 1, height: 1, backgroundColor: 'transparent' },
});
