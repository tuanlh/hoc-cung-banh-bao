import { useContext } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { theme } from './theme';
import { useViewport } from './viewport';

/**
 * Lề an toàn tối thiểu (dp). Thiết bị mục tiêu Galaxy A22 landscape ~800×360dp (20:9, có notch giọt nước):
 * chiều cao là ràng buộc chặt nhất, tay bé cầm hai bên nên chừa lề ngang rộng hơn lề dọc.
 */
export const SAFE_MIN = { horizontal: 24, vertical: 16 } as const;
/** Dải HUD (sao tiến độ bài) phía trên cùng: nội dung bắt đầu dưới dải này, nên sao không chồng lên game nào. */
export const HUD_TOP = 12;
/**
 * Khoảng cách giữa khung nút nhà và nút quay lại (dp). Hiến pháp v1.9.0: KHÔNG còn khoảng cách tối thiểu giữa các
 * nút điều hướng phụ với nhau (hitSlop được phép chồng; nhà giữ 2s, back giữ 1s nên không nhầm). Quyết định người dùng 2026-11-24.
 */
export const NAV_BUTTON_GAP = 12;
/**
 * Chừa bên trái cho cụm nút nhà + nút quay lại (2 nút 48dp, khoảng NAV_BUTTON_GAP=12dp = 108dp) + hitSlop 12 +
 * khoảng cách 24dp tới nút/vật chính, để nội dung game không đè lên góc trên trái (=144).
 */
export const NAV_RESERVE = theme.aux.home * 2 + NAV_BUTTON_GAP + theme.aux.hitSlop + theme.touch.gap;
/**
 * Chừa phía trên (tính từ đỉnh vùng nội dung) cho hàng nút nhà/quay lại: nút 48dp + hitSlop 12 + khoảng cách 24
 * + 4dp dư. Hàng thẻ đặt dưới mức này thì không đè/sát nút nav dù trải rộng toàn chiều ngang.
 */
export const NAV_CLEAR_TOP = 48 + 12 + 24 + 4;
/**
 * Đỉnh cụm nút nhà/quay lại (dp từ mép trên màn) khi không có inset hệ thống lớn hơn. Cố ý CAO hơn lề nội dung (28dp):
 * nút phụ 48dp + hitSlop 12 nằm sát mép trên, nhờ đó không chạm thẻ bài ở bản đồ chủ đề (màn 800×360: khoảng cách
 * viền nút - viền thẻ gần nhất ≥ 24dp, trước đây ~5dp). Quyết định người dùng 2026-11-20.
 */
export const NAV_TOP = 6;
/** Khoảng cách giữa các thẻ trong hàng game (≥ 24dp theo hiến pháp, dư 4dp). */
export const GAME_ROW_GAP = theme.touch.gap + 4;
/** Chiều cao tham chiếu: dưới mức này, kích thước trang trí co lại theo tỉ lệ. */
export const REFERENCE_HEIGHT = 480;
/**
 * KHUNG NỘI DUNG. Trên màn gần vuông, 4:3 hay cửa sổ dọc, nội dung không trải ra hết chiều cao: cao tối đa
 * FRAME_MAX_TALL × bề ngang (nhưng không thấp hơn cỡ tham chiếu), phần dư chia đều trên dưới nên vật cần kéo
 * không bị đẩy về hai đầu màn. Màn rất bè (chia đôi theo chiều dọc) cũng gom ngang tương tự. Ở cỡ tham chiếu
 * 800×360 khung trùng đúng vùng an toàn cũ.
 */
export const FRAME_MIN = { width: 752, height: 316 } as const;
export const FRAME_MAX_TALL = 0.68;
export const FRAME_MAX_WIDE = 2.6;

export interface Insets { top: number; bottom: number; left: number; right: number }

export interface ScreenMetrics {
  width: number;
  height: number;
  /** Lề tới KHUNG NỘI DUNG (lề an toàn cộng phần dư của màn quá cao hoặc quá bè). */
  margin: Insets;
  /** Lề an toàn sát mép màn = max(inset hệ thống, lề tối thiểu): dùng cho nút góc và HUD. */
  edge: Insets;
  /** Vùng nội dung an toàn. */
  contentWidth: number;
  contentHeight: number;
  /** Hệ số co cho vật trang trí (≤ 1). */
  scale: number;
}

export function computeMetrics(width: number, height: number, insets: Insets = { top: 0, bottom: 0, left: 0, right: 0 }): ScreenMetrics {
  const edge: Insets = {
    top: Math.max(insets.top, SAFE_MIN.vertical + HUD_TOP),
    bottom: Math.max(insets.bottom, SAFE_MIN.vertical),
    left: Math.max(insets.left, SAFE_MIN.horizontal),
    right: Math.max(insets.right, SAFE_MIN.horizontal),
  };
  const safeWidth = Math.max(0, width - edge.left - edge.right);
  const safeHeight = Math.max(0, height - edge.top - edge.bottom);
  const maxWidth = Math.max(FRAME_MIN.width, Math.round(safeHeight * FRAME_MAX_WIDE));
  const maxHeight = Math.max(FRAME_MIN.height, Math.round(Math.min(safeWidth, maxWidth) * FRAME_MAX_TALL));
  const extraX = Math.max(0, safeWidth - maxWidth);
  const extraY = Math.max(0, safeHeight - maxHeight);
  const margin: Insets = {
    top: edge.top + Math.floor(extraY / 2),
    bottom: edge.bottom + Math.ceil(extraY / 2),
    left: edge.left + Math.floor(extraX / 2),
    right: edge.right + Math.ceil(extraX / 2),
  };
  return {
    width,
    height,
    margin,
    edge,
    contentWidth: Math.max(0, width - margin.left - margin.right),
    contentHeight: Math.max(0, height - margin.top - margin.bottom),
    scale: Math.min(1, height / REFERENCE_HEIGHT),
  };
}

/** Đỉnh NavCorner: `NAV_TOP`, trừ khi inset hệ thống (notch/status bar) lớn hơn lề tối thiểu thì giữ nguyên inset. */
export function navCornerTop(margin: { top: number }): number {
  return margin.top > SAFE_MIN.vertical + HUD_TOP ? margin.top : NAV_TOP;
}

/** Số liệu màn hình + safe-area. Không cần SafeAreaProvider (thiếu thì coi inset = 0, dùng cho test). */
export function useScreenMetrics(): ScreenMetrics {
  const { width, height } = useViewport();
  const insets = useContext(SafeAreaInsetsContext);
  return computeMetrics(width, height, insets ?? undefined);
}

/**
 * Cỡ ô chọn cho hàng 3 ô căn giữa + 1/3 ô gợi ý lẹm vào MỖI mép (trái: trang trước, phải: trang kế). Mỗi bên
 * còn (W - 3w - 2gap)/2 ≥ gap + w/3 ⇔ 3w + 4gap + 2w/3 ≤ W ⇔ w ≤ 3(W - 4gap)/11. Cũng ≤ 60% chiều cao nội dung (chừa chỗ cho mũi tên gợi ý,
 * sao, linh vật). Không dưới vùng chạm tối thiểu 96dp.
 */
export function choiceSizeFor(metrics: ScreenMetrics, max = 260): number {
  const byWidth = Math.floor(((metrics.width - theme.touch.gap * 4) * 3) / 11);
  const byHeight = Math.floor(metrics.contentHeight * 0.6);
  return Math.max(theme.touch.min, Math.min(max, byWidth, byHeight));
}

/** Co kích thước trang trí theo `scale`, không nhỏ hơn `floor`. */
export function scaled(metrics: ScreenMetrics, base: number, floor = 0): number {
  return Math.max(floor, Math.round(base * metrics.scale));
}

/**
 * Cỡ thẻ cho hàng `n` thẻ đặt DƯỚI dải nút nav (NAV_CLEAR_TOP): vừa chiều rộng (khoảng cách GAME_ROW_GAP),
 * vừa chiều cao còn lại sau dải nav và `reservedHeight` (nhãn dưới thẻ), không dưới 96dp.
 */
export function fitRowBelowNav(
  metrics: ScreenMetrics, n: number, preferred: number = theme.touch.object, reservedHeight = 0,
): number {
  const byWidth = Math.floor((metrics.contentWidth - Math.max(0, n - 1) * GAME_ROW_GAP) / Math.max(1, n));
  const byHeight = Math.floor(metrics.contentHeight - NAV_CLEAR_TOP - reservedHeight);
  return Math.max(theme.touch.min, Math.min(preferred, byWidth, byHeight));
}

/**
 * paddingTop cho hàng thẻ xếp theo mép trên (cột cao thấp khác nhau): hàng nằm giữa phần dưới dải nút, không dính
 * đỉnh khi màn cao hơn cỡ tham chiếu. `rowHeight` là chiều cao lớn nhất của một cột (cả chỗ cho nhãn).
 */
export function centredRowTop(metrics: ScreenMetrics, rowHeight: number): number {
  return NAV_CLEAR_TOP + Math.max(0, Math.floor((metrics.contentHeight - NAV_CLEAR_TOP - rowHeight) / 2));
}

/**
 * Cỡ vật trong một hàng `n` vật: ưu tiên `preferred` (≥ 140dp), co dần để vừa chiều rộng (khoảng cách 24dp)
 * và chiều cao còn lại (`reservedHeight` dành cho nhãn…), nhưng không dưới vùng chạm tối thiểu 96dp.
 */
export function fitRowSize(
  metrics: ScreenMetrics, n: number, preferred: number = theme.touch.object, reservedHeight = 0,
): number {
  const gaps = Math.max(0, n - 1) * theme.touch.gap;
  const byWidth = Math.floor((metrics.contentWidth - gaps) / Math.max(1, n));
  const byHeight = Math.floor(metrics.contentHeight - reservedHeight);
  return Math.max(theme.touch.min, Math.min(preferred, byWidth, byHeight));
}
