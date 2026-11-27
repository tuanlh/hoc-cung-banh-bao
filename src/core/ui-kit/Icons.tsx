import React from 'react';
import { View } from 'react-native';
import { theme } from './theme';

/** Biểu tượng vẽ bằng View (không dùng chữ/emoji trong vùng của bé). */

export function HomeIcon({ size = 56, color = theme.colors.ink }: { size?: number; color?: string }) {
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center' }} testID="icon-home">
      <View
        style={{
          width: 0, height: 0, borderLeftWidth: s / 2, borderRightWidth: s / 2, borderBottomWidth: s * 0.45,
          borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color,
        }}
      />
      <View style={{ width: s * 0.72, height: s * 0.5, backgroundColor: color, borderBottomLeftRadius: 6, borderBottomRightRadius: 6 }}>
        <View style={{ width: s * 0.22, height: s * 0.3, backgroundColor: theme.colors.bg, alignSelf: 'center', marginTop: s * 0.2, borderTopLeftRadius: 6, borderTopRightRadius: 6 }} />
      </View>
    </View>
  );
}

export function LockIcon({ size = 32, color = theme.colors.ink }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center' }} testID="icon-lock">
      <View style={{ width: size * 0.5, height: size * 0.4, borderWidth: size * 0.1, borderColor: color, borderTopLeftRadius: size, borderTopRightRadius: size, borderBottomWidth: 0 }} />
      <View style={{ width: size * 0.8, height: size * 0.55, backgroundColor: color, borderRadius: 6, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: size * 0.16, height: size * 0.22, borderRadius: size * 0.08, backgroundColor: theme.colors.bg, opacity: 0.75 }} />
      </View>
    </View>
  );
}

export function ArrowRightIcon({ size = 48, color = theme.colors.white }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }} testID="icon-arrow-right">
      <View style={{ width: size * 0.45, height: size * 0.2, backgroundColor: color, borderRadius: 4 }} />
      <View
        style={{
          width: 0, height: 0, borderTopWidth: size * 0.3, borderBottomWidth: size * 0.3, borderLeftWidth: size * 0.38,
          borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: color,
        }}
      />
    </View>
  );
}

/** Mặt trời lặn: báo sắp hết giờ. */
export function SunsetIcon({ size = 72 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size * 0.6, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }} testID="icon-sunset">
      <View style={{ width: size * 0.7, height: size * 0.7, borderRadius: size, backgroundColor: '#FF7B00', marginBottom: -size * 0.25 }} />
      <View style={{ position: 'absolute', bottom: 0, width: size, height: 6, backgroundColor: '#B5651D', borderRadius: 3 }} />
    </View>
  );
}

/** Loa; `muted` có gạch chéo, dùng nhấp nháy khi âm lượng 0. */
export function SpeakerIcon({ size = 56, muted }: { size?: number; muted?: boolean }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }} testID="icon-speaker">
      <View style={{ width: size * 0.25, height: size * 0.3, backgroundColor: theme.colors.ink, borderTopLeftRadius: 3, borderBottomLeftRadius: 3 }} />
      <View
        style={{
          width: 0, height: 0, borderTopWidth: size * 0.3, borderBottomWidth: size * 0.3, borderRightWidth: size * 0.35,
          borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: theme.colors.ink,
        }}
      />
      {muted && <View style={{ position: 'absolute', width: size, height: 6, borderRadius: 3, backgroundColor: '#D62828', transform: [{ rotate: '-45deg' }] }} />}
    </View>
  );
}

/** Ngôi sao (kết quả/phần thưởng); `checked`: dấu tích đậm bên trong = bài đã hoàn thành. */
export function StarIcon({ size = 48, filled = true, checked }: { size?: number; filled?: boolean; checked?: boolean }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} testID={filled ? 'icon-star' : 'icon-star-empty'}>
      {filled ? (
        <>
          <Star5 size={size} color="#FF9F1C" />
          <Star5 size={size * 0.86} color="#FFD13B" />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: size * 0.22,
              left: size * 0.32,
              width: Math.max(3, size * 0.14),
              height: Math.max(3, size * 0.14),
              borderRadius: size * 0.07,
              backgroundColor: 'rgba(255,255,255,0.75)',
            }}
          />
        </>
      ) : (
        <Star5 size={size * 0.9} color="rgba(58,46,31,0.14)" />
      )}
      {checked && <CheckIcon size={size * 0.5} color={STAR_CHECK_COLOR} />}
    </View>
  );
}

/** Sao 5 cánh thường: lõi tròn + 5 tam giác xoay 72° quanh tâm (không cần SVG). */
function Star5({ size, color }: { size: number; color: string }) {
  const r = size / 2;
  const h = r * 0.85;
  const hw = h * 0.33;
  const core = r * 0.9;
  return (
    <View style={{ position: 'absolute', width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: core, height: core, borderRadius: core / 2, backgroundColor: color }} />
      {[0, 72, 144, 216, 288].map((deg) => (
        <View
          key={deg}
          style={{ position: 'absolute', width: size, height: size, alignItems: 'center', transform: [{ rotate: `${deg}deg` }] }}
        >
          <View
            style={{
              width: 0, height: 0, borderLeftWidth: hw, borderRightWidth: hw, borderBottomWidth: h,
              borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color,
            }}
          />
        </View>
      ))}
    </View>
  );
}

/** Ánh lấp lánh 4 cánh vẽ bằng View (trang trí). */
export function SparkleIcon({ size = 18, color = theme.colors.goldLight }: { size?: number; color?: string }) {
  const bar = size * 0.28;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: bar, height: size, borderRadius: bar / 2, backgroundColor: color }} />
      <View style={{ position: 'absolute', width: size, height: bar, borderRadius: bar / 2, backgroundColor: color }} />
      <View style={{ width: bar * 1.2, height: bar * 1.2, borderRadius: bar, backgroundColor: '#FFFFFF' }} />
    </View>
  );
}

/** Quyển album sticker: bìa đỏ cam + gáy sẫm, trang giấy lòi ra bên phải, vài sticker nhỏ trên bìa. */
export function AlbumIcon({ size = 96 }: { size?: number }) {
  const w = size * 0.8;
  const h = size;
  const dot = (left: number, top: number, d: number, color: string, radius: number) => (
    <View style={{ position: 'absolute', left, top, width: d, height: d, borderRadius: radius, backgroundColor: color }} />
  );
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} testID="icon-album">
      {/* trang giấy lòi ra */}
      <View style={{ position: 'absolute', width: w, height: h * 0.92, left: size * 0.14, top: size * 0.06, backgroundColor: '#FFF8E7', borderRadius: size * 0.08, borderWidth: 2, borderColor: '#E8DCC0' }} />
      {/* bìa */}
      <View style={{ width: w, height: h * 0.94, backgroundColor: '#E5533D', borderRadius: size * 0.1, overflow: 'hidden', flexDirection: 'row', marginRight: size * 0.08, borderWidth: 2, borderColor: '#FF8A75' }}>
        <View style={{ width: w * 0.16, height: '100%', backgroundColor: '#B83A27' }} />
        <View style={{ flex: 1 }}>
          {/* ánh bóng nhẹ góc trên bìa */}
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: h * 0.18, backgroundColor: 'rgba(255,255,255,0.16)' }} />
          {/* khung nhãn trắng + sao to */}
          <View style={{ position: 'absolute', left: w * 0.12, top: h * 0.12, width: w * 0.56, height: h * 0.3, borderRadius: size * 0.06, backgroundColor: '#FFF8E7', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#F3DEC0' }}>
            <StarIcon size={h * 0.25} />
          </View>
          {/* sticker nhỏ */}
          {dot(w * 0.12, h * 0.52, h * 0.2, '#4FC3F7', h * 0.1)}
          {dot(w * 0.4, h * 0.56, h * 0.18, '#7ED957', h * 0.04)}
          {dot(w * 0.2, h * 0.76, h * 0.14, '#FFD166', h * 0.07)}
          {dot(w * 0.5, h * 0.76, h * 0.12, '#FFFFFF', h * 0.06)}
        </View>
      </View>
    </View>
  );
}

/** Mũi tên quay lại (‹) vẽ bằng View: góc vuông xoay 45°. */
export function BackIcon({ size = 28, color = theme.colors.ink }: { size?: number; color?: string }) {
  const t = Math.max(3, size * 0.16);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} testID="icon-back">
      <View
        style={{
          width: size * 0.5, height: size * 0.5, borderLeftWidth: t, borderBottomWidth: t, borderColor: color,
          borderBottomLeftRadius: t / 2, transform: [{ rotate: '45deg' }, { translateX: size * 0.08 }, { translateY: -size * 0.08 }],
        }}
      />
    </View>
  );
}

export const STAR_CHECK_COLOR = '#1B7F2A';
export const FEEDBACK_GREEN = '#2EB62C';
export const FEEDBACK_RED = '#E5303A';

/** Dấu tích (✓) vẽ bằng View: chữ L xoay -45°. */
export function CheckIcon({ size = 96, color = FEEDBACK_GREEN }: { size?: number; color?: string }) {
  const t = size * 0.16;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} testID="icon-check">
      <View
        style={{
          width: size * 0.34, height: size * 0.62, borderRightWidth: t, borderBottomWidth: t, borderColor: color,
          borderBottomRightRadius: t / 2, transform: [{ rotate: '45deg' }, { translateY: -size * 0.04 }],
        }}
      />
    </View>
  );
}

/** Dấu gạch chéo (✗) vẽ bằng hai thanh xoay ±45°. */
export function CrossIcon({ size = 96, color = FEEDBACK_RED }: { size?: number; color?: string }) {
  const bar = { position: 'absolute' as const, width: size * 0.78, height: size * 0.16, borderRadius: size * 0.08, backgroundColor: color };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} testID="icon-cross">
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}
