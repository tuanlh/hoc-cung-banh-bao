import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { AudioManager } from '../../core/audio';
import { BigTouchable, SceneBackground, theme, useScreenMetrics } from '../../core/ui-kit';
import { PhoneIcon } from './icons';

export const RING_REF = 'sfx/ring';
export const INTRO_VOICE_REF = 'vi/teacher-call-incoming';
export const ACCEPT_GREEN = '#2EB62C';
export const ACCEPT_SIZE = 120;

/**
 * Màn "cuộc gọi đến" (ngang, không chữ): ảnh cô tròn lớn (cắt từ poster dọc) có vòng sáng rung chuông,
 * điện thoại xoay gợi ý xoay máy, một nút nhận xanh ≥120dp. Timeout 10 s do useCallMachine xử lý.
 */
export function IncomingCallScreen({ poster, onAccept }: { poster: ImageSourcePropType; onAccept(): void }) {
  const m = useScreenMetrics();
  const spin = useRef(new Animated.Value(0)).current;
  const accepted = useRef(false);

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(spin, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.delay(400),
      Animated.timing(spin, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    AudioManager.play(RING_REF, { channel: 'sfx' }).catch(() => undefined);
    AudioManager.play(INTRO_VOICE_REF, { channel: 'voice' }).catch(() => undefined);
    return () => {
      loop.stop();
      AudioManager.stopAll();
    };
  }, [spin]);

  const face = Math.round(Math.min(m.height * 0.58, m.width * 0.3));
  const ringScale = spin.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const ringOpacity = spin.interpolate({ inputRange: [0, 1], outputRange: [0.85, 0.15] });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] });
  return (
    <View style={[styles.root, { paddingHorizontal: m.margin.left, paddingVertical: m.margin.top }]} testID="incoming-call">
      <SceneBackground scene="play" />
      <View style={styles.col}>
        {/* Vòng chuông neo theo chính khuôn mặt: đồng tâm dù bên dưới có gợi ý xoay hay không. */}
        <View testID="incoming-portrait" style={{ width: face, height: face }}>
          <Animated.View
            testID="incoming-ring"
            pointerEvents="none"
            style={{ position: 'absolute', left: -14, top: -14, width: face + 28, height: face + 28, borderRadius: (face + 28) / 2, borderWidth: 8, borderColor: ACCEPT_GREEN, opacity: ringOpacity, transform: [{ scale: ringScale }] }}
          />
          <View testID="incoming-face" style={{ width: face, height: face, borderRadius: face / 2, overflow: 'hidden', borderWidth: 6, borderColor: '#fff', backgroundColor: '#ddd' }}>
            <Image source={poster} resizeMode="cover" style={{ width: face, height: (face * 16) / 9, marginTop: -face * 0.08 }} />
          </View>
        </View>
        {/* Gợi ý xoay dọc chỉ khi đang cầm ngang (màn lớn có thể đã ở dọc sẵn). */}
        {m.width > m.height ? (
          <Animated.View style={{ marginTop: 12, transform: [{ rotate }] }} testID="incoming-rotate-hint">
            <PhoneIcon size={Math.round(face * 0.22)} color={theme.colors.ink} />
          </Animated.View>
        ) : null}
      </View>
      <View style={styles.col}>
        <BigTouchable
          testID="call-accept"
          onPress={() => {
            if (accepted.current) return;
            accepted.current = true;
            AudioManager.stopAll();
            onAccept();
          }}
          style={{ width: ACCEPT_SIZE, height: ACCEPT_SIZE, borderRadius: ACCEPT_SIZE / 2, backgroundColor: ACCEPT_GREEN }}
        >
          <PhoneIcon size={56} />
        </BigTouchable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // flexShrink: lề theo cỡ màn; thiếu nó, Yoga giữ chiều cao theo lề cũ khi cửa sổ thấp đi.
  root: { flex: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.bg },
  col: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
