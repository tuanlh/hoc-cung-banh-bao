import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HoldButton } from './HoldButton';
import { BackIcon, HomeIcon } from './Icons';
import { theme } from './theme';
import { NAV_BUTTON_GAP, navCornerTop, useScreenMetrics } from './layout';

/** Back điều hướng: giữ ngắn (~1s) để kích hoạt, không chạm đơn (bé lỡ chạm không mất bài). */
export const BACK_HOLD_SECONDS = 1;
const DEFAULT_HOME_SECONDS = 2;

export interface NavCornerProps {
  /** Về màn hình trước đó (không truyền = không hiện nút Back, vd Lobby). */
  onBack?: () => void;
  /** Về Lobby (giữ `homeSeconds`). */
  onHome?: () => void;
  homeSeconds?: number;
  /** Khoá: không nhận chạm/giữ. */
  disabled?: boolean;
  /** Nút thêm cùng hàng, sau Back (vd nút trang tiếp). */
  extra?: React.ReactNode;
}

/** Bề rộng vùng nút điều hướng (để các phần tử khác né): Home + khoảng cách ≥ 24dp + Back. */
export const navCornerWidth = (buttons: number) => buttons * theme.aux.home + Math.max(0, buttons - 1) * NAV_BUTTON_GAP;

/**
 * Cụm nút điều hướng phụ ở góc trên trái: Home (về Lobby) rồi Back (về màn trước), cách nhau NAV_BUTTON_GAP (48dp = 24 + 2*hitSlop).
 * Cả hai là NGOẠI LỆ khi đếm số nút trên màn (như nút phụ huynh); 48dp, hitSlop 12, mờ 60%.
 */
export function NavCorner({ onBack, onHome, homeSeconds = DEFAULT_HOME_SECONDS, disabled, extra }: NavCornerProps) {
  const { edge } = useScreenMetrics();
  const btn = { backgroundColor: 'rgba(255,255,255,0.75)' };
  return (
    <View style={[styles.pos, { top: navCornerTop(edge), left: edge.left }]} testID="nav-corner">
      {onHome && (
        <View style={{ opacity: theme.aux.opacity }}>
          <HoldButton seconds={homeSeconds} disabled={disabled} testID="home-button" size={theme.aux.home} hitSlop={theme.aux.hitSlop} onComplete={onHome} style={btn}>
            <HomeIcon size={28} />
          </HoldButton>
        </View>
      )}
      {onBack && (
        <View style={{ opacity: theme.aux.opacity }}>
          <HoldButton seconds={BACK_HOLD_SECONDS} disabled={disabled} testID="back-button" size={theme.aux.back} hitSlop={theme.aux.hitSlop} onComplete={onBack} style={btn}>
            <BackIcon size={28} />
          </HoldButton>
        </View>
      )}
      {extra}
    </View>
  );
}

const styles = StyleSheet.create({ pos: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: NAV_BUTTON_GAP } });
