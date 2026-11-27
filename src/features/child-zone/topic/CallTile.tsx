import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Vibration, View } from 'react-native';
import { useProgress } from '../../../core/progress';
import { useSession, type SessionStateName } from '../../../core/session-timer';
import { eligibility } from '../../../core/teacher-call/eligibility';
import { getCall } from '../../../core/teacher-call/manifest';
import { BigTouchable, LockIcon, theme } from '../../../core/ui-kit';

/** Chủ đề có cuộc gọi hợp lệ => thẻ gọi luôn nằm trong danh sách. */
export function hasCallTile(topicId: string): boolean {
  return !!getCall(topicId);
}

/** Thẻ gọi "dùng được" khi: review của chủ đề đã hoàn thành >= 1 lần ∧ có cuộc gọi hợp lệ ∧ còn đủ giờ. Hàm thuần. */
export function callTileEnabled(topicId: string, reviewCompletedCount: number, sessionState: SessionStateName, remainingMs: number): boolean {
  if (reviewCompletedCount < 1) return false;
  const call = getCall(topicId);
  return !!call && eligibility(sessionState, remainingMs, call.durationMs, true);
}

export function useCallTileEnabled(topicId: string): boolean {
  const count = useProgress((s) => s.lessons[`${topicId}-review`]?.completedCount ?? 0);
  const session = useSession();
  return callTileEnabled(topicId, count, session.state, session.remainingMs);
}

/** Ống nghe vẽ bằng View (không chữ). */
function Handset({ size }: { size: number }) {
  const bar = { backgroundColor: '#fff' };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-45deg' }] }}>
      <View style={[bar, { width: size * 0.85, height: size * 0.24, borderRadius: size * 0.12 }]} />
      <View style={[bar, { position: 'absolute', left: size * 0.07, top: size * 0.22, width: size * 0.24, height: size * 0.34, borderRadius: size * 0.08 }]} />
      <View style={[bar, { position: 'absolute', right: size * 0.07, top: size * 0.22, width: size * 0.24, height: size * 0.34, borderRadius: size * 0.08 }]} />
    </View>
  );
}

/** Ô gọi cô trên bản đồ chủ đề: ảnh cô + biểu tượng điện thoại, không chữ. Chỉ import core/teacher-call. */
export function CallTile({ topicId, size, disabled, enabled = true, onCall }: {
  topicId: string; size: number; disabled?: boolean;
  /** false: thẻ mờ + khoá nhỏ; chạm chỉ rung nhẹ, không gọi. */
  enabled?: boolean;
  onCall(topicId: string): void;
}) {
  const call = getCall(topicId);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!enabled) return undefined;
    pulse.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [enabled, pulse]);

  if (!call) return null;

  const ringSize = size + 14;
  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1.05] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.85] });

  return (
    <View style={styles.cell}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {enabled && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: ringSize,
              height: ringSize,
              borderRadius: ringSize / 2,
              borderWidth: 4,
              borderColor: '#52D681',
              backgroundColor: 'rgba(82, 214, 129, 0.2)',
              opacity: ringOpacity,
              transform: [{ scale: ringScale }],
            }}
          />
        )}
        <BigTouchable
          testID="call-tile"
          disabled={disabled}
          onPress={() => {
            if (enabled) onCall(topicId);
            else Vibration.vibrate(30);
          }}
          style={[
            styles.tile,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: enabled ? '#FFFFFF' : 'rgba(255,255,255,0.65)',
              opacity: enabled ? 1 : 0.45,
            },
          ]}
        >
          <Image source={call.poster} style={{ width: size, height: size }} resizeMode="cover" />
          <View style={[styles.badge, { width: size * 0.36, height: size * 0.36, borderRadius: size * 0.18 }]}>
            <Handset size={size * 0.24} />
          </View>
          {!enabled && (
            <View testID="call-tile-lock" style={[styles.lock, { width: size * 0.26, height: size * 0.26, borderRadius: size * 0.13 }]}>
              <LockIcon size={size * 0.16} color="#fff" />
            </View>
          )}
        </BigTouchable>
      </View>
      {/* Đệm bằng chiều cao hàng sao (StarIcon 36) để căn đỉnh/đáy với thẻ bài/review. */}
      <View testID="call-tile-stars-spacer" style={{ height: 36 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { alignItems: 'center', gap: 8 },
  tile: {
    backgroundColor: '#2E9E5B',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 5,
    ...theme.cardShadow,
  },
  lock: {
    position: 'absolute',
    left: 8,
    top: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: '#2E9E5B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
});
