import React from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SETTINGS_RANGES, useSettings } from '../../../core/storage/settings';
import { useSession } from '../../../core/session-timer';
import { theme } from '../../../core/ui-kit';
import { CameraSettings } from '../teacher-call';
import { ParentProgress } from '../progress/ParentProgress';

function Btn({ label, onPress, danger, testID }: { label: string; onPress(): void; danger?: boolean; testID?: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} style={[styles.btn, danger && { backgroundColor: '#D62828' }]}>
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

function Stepper({ label, value, onChange, min, max, step, fmt }: {
  label: string; value: number; onChange(v: number): void; min: number; max: number; step: number; fmt?: (v: number) => string;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Btn label="-" onPress={() => onChange(Math.max(min, +(value - step).toFixed(2)))} testID={`${label}-minus`} />
      <Text style={styles.value}>{fmt ? fmt(value) : value}</Text>
      <Btn label="+" onPress={() => onChange(Math.min(max, +(value + step).toFixed(2)))} testID={`${label}-plus`} />
    </View>
  );
}

/** Vùng phụ huynh (được dùng chữ): cài đặt, điều khiển phiên, tiến độ. */
export function ParentZone({ onClose }: { onClose(): void }) {
  const s = useSettings();
  const session = useSession();
  const R = SETTINGS_RANGES;
  const mm = Math.ceil(session.remainingMs / 60000);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} testID="parent-zone">
      <Text style={styles.h1}>Khu vực phụ huynh</Text>

      <Text style={styles.h2}>Phiên chơi (hiện: {session.state}, còn {mm} phút)</Text>
      <View style={styles.rowWrap}>
        {session.state === 'locked' || session.state === 'ending' ? (
          <Btn label="Mở khoá phiên" onPress={session.unlock} testID="unlock" />
        ) : null}
        <Btn label="Chơi thêm 10 phút" onPress={() => session.extend(10)} testID="extend-10" />
        <Btn label="Phiên mới (đặt lại bộ đếm)" onPress={session.unlock} testID="new-session" />
      </View>

      <Text style={styles.h2}>Cài đặt</Text>
      <Stepper label="Giới hạn phiên (phút)" value={s.sessionLimitMin} min={R.sessionLimitMin.min} max={R.sessionLimitMin.max} step={R.sessionLimitMin.step} onChange={(v) => s.update({ sessionLimitMin: v })} />
      <Stepper
        label="Thời gian nghỉ (phút, 0 = chờ phụ huynh)"
        value={s.restMin ?? 0}
        min={0}
        max={R.restMin.max}
        step={15}
        onChange={(v) => s.update({ restMin: v === 0 ? null : Math.max(R.restMin.min, v) })}
      />
      <Pressable style={styles.row} onPress={() => s.update({ musicEnabled: !s.musicEnabled })} testID="toggle-music">
        <Text style={styles.label}>Nhạc nền: {s.musicEnabled ? 'Bật' : 'Tắt'}</Text>
      </Pressable>
      <Stepper label="Âm lượng nhạc" value={s.musicVolume} min={0} max={1} step={0.1} onChange={(v) => s.update({ musicVolume: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
      <Stepper label="Âm lượng giọng nói" value={s.voiceVolume} min={R.voiceVolume.min} max={1} step={0.1} onChange={(v) => s.update({ voiceVolume: v })} fmt={(v) => `${Math.round(v * 100)}%`} />

      <ParentProgress />

      <CameraSettings />

      <Text style={styles.h2}>Chống thoát nhầm (Screen pinning)</Text>
      <Text style={styles.p}>
        Để bé không thoát ra ngoài app bằng nút Home/Recent: Cài đặt → Bảo mật → Ghim màn hình (Screen pinning) → bật.
        Sau đó mở app, bấm nút Recent và chạm biểu tượng ghim trên thẻ app. Muốn bỏ ghim: giữ đồng thời Back và Recent.
      </Text>

      <View style={styles.rowWrap}>
        <Btn label="Quay lại cho bé" onPress={onClose} testID="close-parent" />
        <Btn label="Thoát app" onPress={() => BackHandler.exitApp()} danger testID="exit-app" />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: { padding: 32, gap: 12 },
  h1: { fontSize: 36, fontWeight: '700', color: theme.colors.ink },
  h2: { fontSize: 24, fontWeight: '700', color: theme.colors.ink, marginTop: 16 },
  p: { fontSize: 18, color: theme.colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  label: { fontSize: 20, color: theme.colors.ink, flexShrink: 1, minWidth: 280 },
  value: { fontSize: 22, minWidth: 64, textAlign: 'center', color: theme.colors.ink },
  btn: { backgroundColor: theme.colors.primary, paddingVertical: 14, paddingHorizontal: 22, borderRadius: 16 },
  btnText: { color: theme.colors.white, fontSize: 20, fontWeight: '700' },
});
