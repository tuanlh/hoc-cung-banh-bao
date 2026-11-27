import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { QA } from './flags';
import { registerQaNode } from './targets';

/**
 * Thành phần phụ chỉ có ở chế độ QA: lớp phủ trong suốt (không bắt chạm) phủ kín vùng chạm cha,
 * mang testID ngữ nghĩa (`target-correct`, `target-wrong-N`) để bộ chạy QA chạm/kéo đúng vào vùng cha.
 * `data`: thông tin thêm cho bộ chạy (vd đường nét cần tô, dp so với vùng). Bản phát hành: trả null.
 */
export function QaTarget({ id, data }: { id?: string; data?: unknown }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  useEffect(() => {
    if (!QA || !id) return undefined;
    return registerQaNode({ id, ref, data: () => dataRef.current });
  }, [id]);
  if (!QA || !id) return null;
  return <View ref={ref} testID={id} collapsable={false} pointerEvents="none" style={StyleSheet.absoluteFill} {...(data !== undefined ? { qaData: data } : null)} />;
}
