import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HoldButton, LockIcon, theme, useScreenMetrics } from '../../core/ui-kit';

export const PARENT_HOLD_SECONDS = 3;

/** Nút phụ huynh: ổ khoá nhỏ 40dp (hitSlop 12), góc trên phải, mờ 40%, giữ 3 giây. Ngoại lệ vùng chạm ≥ 96dp. */
export function ParentButton({ onOpen, disabled }: { onOpen(): void; disabled?: boolean }) {
  const { edge } = useScreenMetrics();
  return (
    <View style={[styles.pos, { top: edge.top, right: edge.right }]} testID="parent-button-wrap">
      <View style={{ opacity: 0.4 }}>
        <HoldButton seconds={PARENT_HOLD_SECONDS} size={theme.aux.parent} hitSlop={theme.aux.hitSlop} onComplete={onOpen} disabled={disabled} testID="parent-button">
          <LockIcon size={24} />
        </HoldButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ pos: { position: 'absolute', top: 16, right: 16 } });
