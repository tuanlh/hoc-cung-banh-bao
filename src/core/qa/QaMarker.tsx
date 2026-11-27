import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { QA } from './flags';
import { qaEvent } from './events';

/** Chờ vòng đầu vẽ xong (ảnh/animation vào) trước khi báo sẵn sàng. */
const SETTLE_MS = 400;

/**
 * Marker 1x1 trong suốt chỉ có ở chế độ QA (accessible + label để vào `maestro hierarchy`), hiện sau khi `ready` = true
 * và đã ổn định ~400ms; phát QA_EVT `event` (nếu có). Bản phát hành: trả null.
 */
export function QaMarker({ id, ready, event, data }: { id: string; ready: boolean; event?: string; data?: Record<string, unknown> }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!QA || !ready) {
      setShown(false);
      return undefined;
    }
    const t = setTimeout(() => {
      requestAnimationFrame(() => {
        setShown(true);
        if (event) qaEvent(event, data);
      });
    }, SETTLE_MS);
    return () => clearTimeout(t);
  }, [ready, event]);
  if (!QA || !shown) return null;
  return <View testID={id} accessible accessibilityLabel={id} collapsable={false} pointerEvents="none" style={styles.marker} />;
}

const styles = StyleSheet.create({
  marker: { position: 'absolute', top: 0, left: 0, width: 1, height: 1, backgroundColor: 'transparent' },
});
