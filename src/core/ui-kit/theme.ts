export const theme = {
  colors: {
    bg: '#FFF4D6',
    bgTop: '#FFF9EA',
    bgWarm: '#FFE8B8',
    skyTop: '#E4F4FF',
    skySoft: '#F2FAFF',
    hillBack: '#CFEFA8',
    hillFront: '#B2E584',
    primary: '#FF9F1C',
    primaryDark: '#E07B00',
    accent: '#2EC4B6',
    gold: '#FFC107',
    goldLight: '#FFE066',
    goldGlow: 'rgba(255, 193, 7, 0.42)',
    gloss: 'rgba(255, 255, 255, 0.45)',
    glossStrong: 'rgba(255, 255, 255, 0.78)',
    cardBorder: 'rgba(255, 255, 255, 0.9)',
    cardLip: 'rgba(58, 46, 31, 0.14)',
    pillBg: '#FFFDF5',
    pillBorder: '#F3E3BD',
    duskSky: '#CFC7EC',
    duskMid: '#DDD7F4',
    duskHill: '#B7AEDD',
    moonGold: '#FFF4B8',
    ink: '#3A2E1F',
    white: '#FFFFFF',
    shadow: 'rgba(0,0,0,0.25)',
  },
  cardShadow: {
    shadowColor: '#5C3D1E',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  softShadow: {
    shadowColor: '#5C3D1E',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  touch: { min: 96, primary: 120, gap: 24, object: 140 },
  /** Nút phụ (nhà, phụ huynh): NGOẠI LỆ của vùng chạm ≥ 96dp; hiển thị nhỏ, hitSlop mở rộng vùng bấm. */
  aux: { home: 48, back: 48, parent: 40, hitSlop: 12, opacity: 0.6 },
  font: { content: 'Baloo2_800ExtraBold', body: 'Nunito_700Bold' },
  fontSize: { content: 48, letter: 160 },
  radius: 28,
} as const;

/**
 * Kích thước ô chọn (3 ô + nút trang tiếp + khoảng cách) co theo chiều rộng VÀ chiều cao màn hình.
 * Thiết bị mục tiêu Galaxy A22 landscape ~800×360dp: chiều cao là ràng buộc chặt, nên ô không
 * vượt quá ~55% chiều cao (chừa chỗ cho linh vật/sao/lề), tối thiểu theo chuẩn vùng chạm.
 */
export function choiceSize(windowWidth: number, windowHeight?: number, max = 260): number {
  const gaps = theme.touch.gap * 4;
  const margin = 48;
  const next = theme.touch.min;
  const byWidth = Math.floor((windowWidth - gaps - margin - next) / 3);
  const byHeight = windowHeight ? Math.floor(windowHeight * 0.55) : Infinity;
  return Math.max(theme.touch.min, Math.min(max, byWidth, byHeight));
}
