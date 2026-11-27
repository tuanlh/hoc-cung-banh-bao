import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Text, View, type StyleProp, type TextStyle } from 'react-native';
import type { LearningItem } from '../content/schema';
import { theme } from './theme';

export type LabelField = 'en' | 'letter' | 'value' | 'phrase';
type LabelItem = Pick<LearningItem, 'id' | 'en' | 'kind' | 'letter' | 'value'>;

/** Cỡ chữ cái/số đơn: luôn 160sp, KHÔNG co dưới 160sp kể cả màn ≤ 360dp (D3, FR-033). Tham số scale giữ để tương thích. */
export const LETTER_MIN_SP = 160;
export const LABEL_MIN_SP = 48;
export const MAX_LABELS_PER_SCREEN = 4;
/** Game count hiện nhãn số cho từng vật đã đếm (≤ 1 nhãn/mục, tối đa 10). */
export const MAX_LABELS_COUNT_GAME = 10;
export const HIGHLIGHT_MS = 150;
export const HIGHLIGHT_SCALE = 1.12;
/** Chế độ fitWidth (memory-match, drag-match): đệm ngang, viền, tỉ lệ cỡ chữ tối đa và tối thiểu. */
export const FIT_PADDING_H = 4;
export const FIT_BORDER = 3;
export const FIT_MAX_FONT_RATIO = 0.3;
export const FIT_MIN_FONT_SCALE = 0.25;
export const LABEL_PILL_BG = '#FFFDF5';
export const CONTENT_TEXT_RE = /^[A-Za-z0-9 '!?.,-]+$/;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function letterFontSize(_scale = 1): number {
  return Math.max(LETTER_MIN_SP, theme.fontSize.letter);
}

/** Tỉ lệ tương phản WCAG giữa hai màu #RRGGBB. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.replace('#', ''), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Văn bản hiển thị theo field; null nếu không hợp lệ. en: chữ thường; letter: "A a"; value: chữ số; phrase: giữ nguyên. */
export function labelText(item: LabelItem, field: LabelField): string | null {
  let text: string | undefined;
  switch (field) {
    case 'en': text = item.en.toLowerCase(); break;
    case 'phrase': text = item.en; break;
    case 'letter': {
      const l = item.letter ?? item.en;
      text = l.length === 1 && /[A-Za-z]/.test(l) ? `${l.toUpperCase()} ${l.toLowerCase()}` : l;
      break;
    }
    case 'value': text = item.value === undefined ? undefined : String(item.value); break;
  }
  if (!text || !CONTENT_TEXT_RE.test(text)) return null;
  return text;
}

function defaultField(item: LabelItem): LabelField {
  return item.kind === 'letter' ? 'letter' : item.kind === 'number' ? 'value' : item.kind === 'phrase' ? 'phrase' : 'en';
}

/** Ngân sách nhãn: ≤ 1 nhãn/mục, ≤ 4 nhãn/màn. Không có Provider thì không kiểm soát. */
export interface LabelBudget {
  acquire(itemId: string): 'ok' | 'duplicate' | 'full';
  release(itemId: string): void;
}
export const LabelBudgetContext = createContext<LabelBudget | null>(null);

export function createLabelBudget(max = MAX_LABELS_PER_SCREEN): LabelBudget {
  const held = new Map<string, number>();
  return {
    acquire(id) {
      if (held.has(id)) return 'duplicate';
      if (held.size >= max) return 'full';
      held.set(id, 1);
      return 'ok';
    },
    release(id) { held.delete(id); },
  };
}

export function LabelBudgetProvider({ children, max }: { children: React.ReactNode; max?: number }) {
  const budget = useMemo(() => createLabelBudget(max), [max]);
  return <LabelBudgetContext.Provider value={budget}>{children}</LabelBudgetContext.Provider>;
}

/** Nơi DUY NHẤT được render chữ trong vùng của bé, và chỉ với dữ liệu LearningItem. */
export function ContentLabel({
  item, field, highlight = false, speaking = false, style, fitWidth, bare = false,
}: {
  /** Chỉ chữ, không khung: dùng khi chữ in thẳng lên vật (vd thân bóng bay). */
  bare?: boolean;
  item: LabelItem;
  /** Mặc định suy từ item.kind. */
  field?: LabelField;
  highlight?: boolean;
  /** Đang phát âm mục này: đồng bộ hiệu ứng nổi bật & nảy nhẹ. */
  speaking?: boolean;
  style?: StyleProp<TextStyle>;
  /**
   * Chế độ nhãn vừa khít (QUYẾT ĐỊNH NGƯỜI DÙNG 2026-11-20 memory-match; 2026-11-22 thêm drag-match, chữ 24sp một dòng): nhãn có chiều rộng
   * CỐ ĐỊNH đúng bằng `fitWidth` (= chiều rộng ô thẻ), chữ co để vừa một dòng, KHÔNG áp sàn
   * 160sp/48sp, không scale khi highlight (chỉ đổi viền) để không bao giờ vượt ô.
   */
  fitWidth?: number;
}) {
  const f = field ?? defaultField(item);
  const text = labelText(item, f);
  const budget = useContext(LabelBudgetContext);
  const [blocked, setBlocked] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;
  const active = highlight || speaking;

  useEffect(() => {
    if (!budget || text === null) return;
    const r = budget.acquire(item.id);
    if (r !== 'ok') {
      setBlocked(true);
      if (__DEV__) throw new Error(`ContentLabel: vượt ngân sách nhãn (${r}) cho mục "${item.id}"`);
      return;
    }
    return () => budget.release(item.id);
  }, [budget, item.id, text]);

  useEffect(() => {
    const fit = fitWidth !== undefined;
    if (active && !fit) {
      const anim = Animated.sequence([
        Animated.timing(scale, { toValue: HIGHLIGHT_SCALE + 0.04, duration: 95, useNativeDriver: true }),
        Animated.spring(scale, { toValue: HIGHLIGHT_SCALE, friction: 5, tension: 180, useNativeDriver: true }),
      ]);
      anim.start();
      return () => anim.stop();
    }
    const anim = Animated.timing(scale, { toValue: 1, duration: HIGHLIGHT_MS, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [active, scale, fitWidth]);

  if (text === null) {
    if (__DEV__) console.warn(`ContentLabel: chuỗi không hợp lệ cho mục "${item.id}" (field ${f})`);
    return null;
  }
  if (blocked) return null;

  const glowStyle = active
    ? { shadowColor: theme.colors.primary, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 6 }
    : { shadowColor: '#5C3D1E', shadowOpacity: 0.1, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 2 };

  if (fitWidth !== undefined) {
    const innerWidth = Math.max(1, fitWidth - FIT_PADDING_H * 2 - FIT_BORDER * 2);
    // Cỡ khởi đầu: vừa một dòng theo độ dài chuỗi (~0,55 em/ký tự), trần 0,3×fitWidth để không cao quá phần chừa cho nhãn.
    const startSize = Math.min(fitWidth * FIT_MAX_FONT_RATIO, innerWidth / (Math.max(text.length, 2) * 0.55));
    return (
      <Animated.View
        testID={`label-${item.id}`}
        style={[
          {
            alignSelf: 'center',
            width: fitWidth,
            backgroundColor: LABEL_PILL_BG,
            borderRadius: theme.radius,
            paddingHorizontal: FIT_PADDING_H,
            borderWidth: FIT_BORDER,
            borderColor: active ? theme.colors.primary : theme.colors.pillBorder,
            overflow: 'hidden',
          },
          glowStyle,
        ]}
      >
        <Text
          testID={`label-${item.id}-text`}
          // Vùng của bé: chữ nằm trong ô có cỡ cố định và đã to sẵn, nên không phóng thêm theo cỡ chữ hệ thống.
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={FIT_MIN_FONT_SCALE}
          style={[
            { fontFamily: theme.font.content, color: theme.colors.ink, fontSize: startSize, textAlign: 'center' },
            style,
          ]}
        >
          {text}
        </Text>
      </Animated.View>
    );
  }

  const big = f === 'letter' || f === 'value';
  const fontSize = big ? letterFontSize() : Math.max(LABEL_MIN_SP, theme.fontSize.content);
  return (
    <Animated.View
      testID={`label-${item.id}`}
      style={[
        {
          alignSelf: 'center',
          backgroundColor: LABEL_PILL_BG,
          borderRadius: theme.radius,
          paddingHorizontal: 18,
          borderWidth: 3,
          borderColor: active ? theme.colors.primary : theme.colors.pillBorder,
          transform: [{ scale }],
        },
        glowStyle,
        bare && { backgroundColor: 'transparent', borderWidth: 0, paddingHorizontal: 0, elevation: 0, shadowOpacity: 0 },
      ]}
    >
      <View>
        <Text
          testID={`label-${item.id}-text`}
          // Vùng của bé: không phóng theo cỡ chữ hệ thống (chữ đã tính theo sân khấu ảo; phóng thêm sẽ rớt dòng, mất chữ).
          allowFontScaling={false}
          style={[
            { fontFamily: theme.font.content, color: theme.colors.ink, fontSize, textAlign: 'center' },
            style,
          ]}
        >
          {text}
        </Text>
      </View>
    </Animated.View>
  );
}
