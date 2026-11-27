import { NAV_BUTTON_GAP, NAV_RESERVE } from '../../src/core/ui-kit/layout';
import { navCornerWidth } from '../../src/core/ui-kit/NavCorner';
import { theme } from '../../src/core/ui-kit/theme';

describe('NavCorner gap (hiến pháp v1.9.0: không ràng buộc khe giữa các nút phụ)', () => {
  it('Home và Back đặt sát nhau: khe khung nút = 12dp', () => {
    expect(NAV_BUTTON_GAP).toBe(12);
  });

  it('navCornerWidth khớp công thức', () => {
    expect(navCornerWidth(1)).toBe(theme.aux.home);
    expect(navCornerWidth(2)).toBe(theme.aux.home * 2 + NAV_BUTTON_GAP);
    expect(navCornerWidth(2)).toBe(108);
  });

  it('NAV_RESERVE chừa đủ cụm nút + hitSlop + 24dp tới nút/vật chính', () => {
    expect(NAV_RESERVE).toBe(navCornerWidth(2) + theme.aux.hitSlop + theme.touch.gap);
    expect(NAV_RESERVE).toBe(144);
  });
});
