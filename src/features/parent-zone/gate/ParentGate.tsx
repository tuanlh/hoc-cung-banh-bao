import { random } from '../../../core/random';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme, useScreenMetrics } from '../../../core/ui-kit';

export const GATE_TIMEOUT_MS = 15_000;
export const GATE_HOLD_SECONDS = 3;

export interface GateQuestion {
  a: number;
  b: number;
  answer: number;
}

/** Phép cộng có tổng 10-18 (hai số 1-9). */
export function generateGate(rnd: () => number = random): GateQuestion {
  const sum = 10 + Math.floor(rnd() * 9); // 10..18
  const minA = Math.max(1, sum - 9);
  const maxA = Math.min(9, sum - 1);
  const a = minA + Math.floor(rnd() * (maxA - minA + 1));
  return { a, b: sum - a, answer: sum };
}

export function checkGateAnswer(q: GateQuestion, input: string): boolean {
  return input.length > 0 && Number(input) === q.answer;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

/** Vùng phụ huynh: được dùng chữ. Sai hoặc quá 15 giây -> onFail (quay lại vùng của bé). */
export function ParentGate({
  onPass, onFail, rnd, timeoutMs = GATE_TIMEOUT_MS,
}: {
  onPass(): void;
  onFail(): void;
  rnd?: () => number;
  timeoutMs?: number;
}) {
  const q = useMemo(() => generateGate(rnd), [rnd]);
  const [input, setInput] = useState('');

  useEffect(() => {
    const t = setTimeout(onFail, timeoutMs);
    return () => clearTimeout(t);
  }, [onFail, timeoutMs]);

  const press = (k: string) => {
    const next = (input + k).slice(0, 2);
    setInput(next);
    if (next.length >= String(q.answer).length) {
      if (checkGateAnswer(q, next)) onPass();
      else onFail();
    }
  };

  const m = useScreenMetrics();
  const L = gateLayout(m.contentWidth, m.contentHeight);

  // Chữ không phóng theo font scale hệ thống (allowFontScaling=false) để bố cục tính bằng dp luôn đúng.
  return (
    <View
      style={[styles.root, { paddingTop: m.margin.top, paddingBottom: m.margin.bottom, paddingLeft: m.margin.left, paddingRight: m.margin.right }]}
      testID="parent-gate"
    >
      <View style={[styles.left, { width: L.leftW, marginRight: L.colGap }]}>
        <Text
          style={styles.title}
          testID="gate-title"
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
        >
          Dành cho phụ huynh
        </Text>
        <Text style={styles.q} testID="gate-question" allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {q.a} + {q.b} = {input || '?'}
        </Text>
      </View>
      <View style={[styles.pad, { width: L.padW, height: L.padH, gap: L.gap }]}>
        {KEYS.map((k) => (
          <Pressable
            key={k}
            testID={`key-${k}`}
            style={[styles.key, { width: L.keyW, height: L.keyH }]}
            onPress={() => press(k)}
          >
            <Text style={styles.keyText} allowFontScaling={false}>{k}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export const GATE_KEY_MIN = 72;
export const GATE_KEY_MAX_W = 96;
export const GATE_KEY_MAX_H = 96;
const GATE_PAD_GAP = 10;
const GATE_COL_GAP = 20;
const GATE_LEFT_MIN = 210;
/** Cỡ chữ tiêu đề (sp): ~18 ký tự × ~0.52em ≈ 187dp, vừa một dòng trong cột trái ≥ 210dp; adjustsFontSizeToFit thu thêm nếu cần. */
export const GATE_TITLE_SP = 20;

export interface GateLayout {
  keyW: number;
  keyH: number;
  gap: number;
  colGap: number;
  /** Lưới phím 5 cột × 2 hàng. */
  padW: number;
  padH: number;
  /** Cột trái (tiêu đề + phép tính). */
  leftW: number;
  totalW: number;
  totalH: number;
}

/**
 * Bố cục 2 cột ngang: trái = tiêu đề + phép tính, phải = lưới phím 5×2.
 * `contentWidth/contentHeight` là vùng an toàn (đã trừ lề). Phím ≥ 72dp.
 */
export function gateLayout(contentWidth: number, contentHeight: number): GateLayout {
  const gap = GATE_PAD_GAP;
  const colGap = GATE_COL_GAP;
  const byW = Math.floor((contentWidth - GATE_LEFT_MIN - colGap - 4 * gap) / 5);
  const byH = Math.floor((contentHeight - gap) / 2);
  const keyW = Math.max(GATE_KEY_MIN, Math.min(GATE_KEY_MAX_W, byW));
  const keyH = Math.max(GATE_KEY_MIN, Math.min(GATE_KEY_MAX_H, byH));
  const padW = 5 * keyW + 4 * gap;
  const padH = 2 * keyH + gap;
  const leftW = Math.max(GATE_LEFT_MIN, contentWidth - padW - colGap);
  return { keyW, keyH, gap, colGap, padW, padH, leftW, totalW: leftW + colGap + padW, totalH: padH };
}

const styles = StyleSheet.create({
  // flexShrink: lề theo cỡ màn; thiếu nó, Yoga giữ chiều cao theo lề cũ khi cửa sổ thấp đi.
  root: { flex: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bg },
  left: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: GATE_TITLE_SP, alignSelf: 'stretch', color: theme.colors.ink, textAlign: 'center' },
  q: { fontSize: 48, fontWeight: '700', color: theme.colors.ink, textAlign: 'center', alignSelf: 'stretch' },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  key: { borderRadius: 24, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 40, color: theme.colors.white, fontWeight: '700' },
});
