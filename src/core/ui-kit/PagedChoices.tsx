import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import { BackIcon } from './Icons';
import { theme } from './theme';
import { toStage, useViewport } from './viewport';

export const PAGE_SIZE = 3;
/** Quãng vuốt ngang tối thiểu (dp) để đổi trang. */
export const SWIPE_THRESHOLD = 40;

export function pageCount(total: number, pageSize = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}
export function pageItems<T>(items: T[], page: number, pageSize = PAGE_SIZE): T[] {
  return items.slice(page * pageSize, page * pageSize + pageSize);
}
/** Trang chứa mục gợi ý (mặc định trang 0). */
export function pageOfIndex(index: number, pageSize = PAGE_SIZE): number {
  return index < 0 ? 0 : Math.floor(index / pageSize);
}
/** Trang kế (không lặp vòng: trang cuối giữ nguyên). Quyết định người dùng 2026-11-20. */
export const nextPage = (page: number, total: number, pageSize = PAGE_SIZE) =>
  Math.min(page + 1, pageCount(total, pageSize) - 1);
/** Trang trước (không lặp vòng: trang đầu giữ nguyên). */
export const prevPage = (page: number, total: number, pageSize = PAGE_SIZE) =>
  Math.max(Math.min(page, pageCount(total, pageSize) - 1) - 1, 0);

/** Hướng của một lần vuốt: dx < -ngưỡng và chủ yếu ngang = trang kế (1); dx > ngưỡng = trang trước (-1). */
export function swipeDirection(dx: number, dy: number, threshold = SWIPE_THRESHOLD): 1 | -1 | 0 {
  if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}

export interface Paging {
  page: number;
  count: number;
  /** Có > 1 trang (hiện nút tiếp / cho vuốt). */
  hasPages: boolean;
  /** `durationMs`: lật chậm, êm (dùng khi app tự lật để bé kịp nhìn theo). */
  next(opts?: { durationMs?: number }): void;
  prev(): void;
  /** Hướng lần đổi trang gần nhất (cho hiệu ứng trượt). */
  dir: React.MutableRefObject<1 | -1>;
  /** Thời lượng riêng của lần lật gần nhất; undefined = lật thường. */
  slowMs: React.MutableRefObject<number | undefined>;
}

/** Trạng thái phân trang (không lặp vòng: đầu/cuối chỉ đi một chiều); mở sẵn `initialPage` hoặc trang chứa mục gợi ý. */
export function usePaging(total: number, suggestedIndex = -1, initialPage?: number): Paging {
  const count = pageCount(total);
  // initialPage (nếu có) ưu tiên hơn trang của mục gợi ý, kẹp vào [0, count-1].
  const [page, setPage] = useState(() =>
    initialPage === undefined ? pageOfIndex(suggestedIndex) : Math.max(0, Math.min(initialPage, count - 1)),
  );
  const dir = useRef<1 | -1>(1);
  const slowMs = useRef<number | undefined>(undefined);
  const next = useCallback((opts?: { durationMs?: number }) => {
    dir.current = 1;
    slowMs.current = opts?.durationMs;
    setPage((p) => Math.min(p + 1, count - 1));
  }, [count]);
  const prev = useCallback(() => {
    dir.current = -1;
    slowMs.current = undefined;
    setPage((p) => Math.max(p - 1, 0));
  }, [count]);
  return { page, count, hasPages: total > PAGE_SIZE, next, prev, dir, slowMs };
}

export interface PagedChoicesProps<T> {
  items: T[];
  suggestedIndex?: number;
  renderItem(item: T, index: number): React.ReactNode;
  /** Trạng thái phân trang do màn hình sở hữu; không truyền = tự quản. */
  paging?: Paging;
  testID?: string;
  /** Khoá vuốt (vd khi đang mở một mục). */
  disabled?: boolean;
  /** Bé bắt đầu vuốt (trước khi trang đổi). */
  onSwipeStart?(): void;
}

/** Độ mờ của thẻ gợi ý ở mép màn, và thời gian chúng hiện lại sau khi trang dừng. */
export const PEEK_OPACITY = 0.35;
const PEEK_FADE_MS = 220;

/** Thời lượng lật trang (ms). */
export const PAGE_FLIP_MS = 300;
/** Khoảng tối thiểu giữa hai tiếng lật trang (ms) để lật liên tục không dồn âm. */
export const FLIP_SFX_MIN_GAP_MS = 150;

/** Tiếng vuốt trang: sfx ngắn (~0,24 s), nhỏ nhẹ. */
export const SWIPE_SFX_REF = 'sfx/swipe';
export const SWIPE_SFX_VOLUME = 0.35;

let lastFlipSfx = 0;
/** Phát tiếng vuốt trang; im khi giọng cô đang nói (nguyên tắc III) và giãn cách tối thiểu FLIP_SFX_MIN_GAP_MS. */
export function playFlipSfx(): void {
  const now = Date.now();
  if (now - lastFlipSfx < FLIP_SFX_MIN_GAP_MS) return;
  try {
    // require lười: tránh nạp expo-audio khi ui-kit được import (test/đường không cần âm thanh)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { AudioManager } = require('../audio') as typeof import('../audio');
    if (AudioManager.isVoicePlaying) return;
    lastFlipSfx = now;
    void Promise.resolve(AudioManager.play(SWIPE_SFX_REF, { channel: 'sfx', volume: SWIPE_SFX_VOLUME })).catch(() => undefined);
  } catch {
    // âm thanh lỗi không được làm hỏng UI
  }
}

/**
 * <= 3 mục/trang, chỉ vuốt ngang, KHÔNG lặp vòng (trang đầu chỉ vuốt tới, trang cuối chỉ vuốt lui); mở sẵn trang chứa mục gợi ý.
 * Khi có nhiều trang, ~1/3 thẻ đầu trang kế lẹm vào mép phải (trừ trang cuối) và ~1/3 thẻ cuối trang trước lẹm vào mép trái
 * (trừ trang đầu), mờ, không chạm được, để gợi ý vuốt. Kèm chấm trang & mũi tên gợi ý nhịp nhẹ (chỉ hiển thị, không nhận chạm).
 */
export function PagedChoices<T>({ items, suggestedIndex = -1, renderItem, paging: external, testID, disabled, onSwipeStart }: PagedChoicesProps<T>) {
  const own = usePaging(items.length, suggestedIndex);
  const paging = external ?? own;
  const { page, count, hasPages } = paging;
  const { width: screenW, height: screenH } = useViewport();
  // Cỡ thẻ phụ thuộc cả hai chiều: đo lại khi một trong hai đổi (xoay máy, chia đôi màn).
  const screenKey = `${screenW}x${screenH}`;
  // Bề rộng hàng ĐỦ 3 thẻ chuẩn (đo từ lớp hiện tại, chỉ khi trang có đúng PAGE_SIZE thẻ; giá trị đầu tiên thắng).
  // Thẻ gợi ý neo theo hình học này, không phụ thuộc bề rộng thẻ gợi ý (thẻ cuối có thể khác cỡ, vd ô review to hơn).
  const [fullRow, setFullRow] = useState({ w: 0, key: '' });
  const fullRowW = fullRow.key === screenKey ? fullRow.w : 0;
  const onRowLayout = useCallback(
    (w: number) => setFullRow((prev) => (prev.w > 0 && prev.key === screenKey ? prev : { w, key: screenKey })),
    [screenKey],
  );

  // Giữ handler mới nhất trong ref để PanResponder (tạo một lần) không bị cũ.
  const live = useRef({ paging, disabled, onSwipeStart });
  live.current = { paging, disabled, onSwipeStart };
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) =>
        !live.current.disabled && live.current.paging.hasPages && Math.abs(toStage(g.dx)) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => live.current.onSwipeStart?.(),
      onPanResponderRelease: (_e, g) => {
        if (live.current.disabled) return;
        const d = swipeDirection(toStage(g.dx), toStage(g.dy));
        const { page: cur, count: n } = live.current.paging;
        // Không lặp vòng: không có trang theo hướng vuốt thì đứng yên (không lật, không âm whoosh).
        if (d === 1 && cur < n - 1) live.current.paging.next();
        else if (d === -1 && cur > 0) live.current.paging.prev();
      },
    }),
  ).current;

  // Khi trang đổi: giữ lại trang cũ làm lớp "ra" (đặt state ngay lúc render để không có khung hình nhấp nháy).
  const [shownPage, setShownPage] = useState(page);
  const [outgoing, setOutgoing] = useState<{ page: number; dir: 1 | -1 } | null>(null);
  if (shownPage !== page) {
    setOutgoing({ page: shownPage, dir: paging.dir.current });
    setShownPage(page);
  }
  const progress = useRef(new Animated.Value(1)).current;
  const lastPage = useRef(page);
  useEffect(() => {
    if (lastPage.current === page) return;
    lastPage.current = page;
    playFlipSfx();
  }, [page]);
  const dir = outgoing?.dir ?? paging.dir.current;
  // Thẻ gợi ý ở hai mép ẩn trong lúc trang trượt (nếu không sẽ chồng lên thẻ thật đang chạy qua), rồi hiện dần.
  const peekIn = useRef(new Animated.Value(1)).current;
  useLayoutEffect(() => {
    if (!outgoing) return undefined;
    peekIn.stopAnimation();
    peekIn.setValue(0);
    progress.stopAnimation();
    progress.setValue(0);
    const slow = paging.slowMs.current;
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: slow ?? PAGE_FLIP_MS,
      // Lật tự động: tăng tốc rồi hãm dần để mắt bé kịp bám theo; lật theo tay: phản hồi ngay.
      easing: slow ? Easing.inOut(Easing.cubic) : Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (!finished) return;
      setOutgoing(null);
      Animated.timing(peekIn, { toValue: 1, duration: PEEK_FADE_MS, useNativeDriver: true }).start();
    });
    return () => anim.stop();
  }, [outgoing, progress, peekIn]);
  const peekOpacity = peekIn.interpolate({ inputRange: [0, 1], outputRange: [0, PEEK_OPACITY] });

  // Nhịp nhẹ cho mũi tên gợi ý vuốt trang (chỉ hiển thị, pointerEvents="none").
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!hasPages) return undefined;
    pulse.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [hasPages, pulse]);

  const hintOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.95] });
  const prevShift = pulse.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });
  const nextShift = pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });
  const hasPrev = hasPages && page > 0;
  const hasNext = hasPages && page < count - 1;

  const layer = (p: number, isOut: boolean) => (
    <PageLayer
      key={isOut ? 'out' : 'in'}
      page={p}
      items={items}
      renderItem={renderItem}
      hasPages={hasPages}
      screenW={screenW}
      fullRowW={fullRowW}
      onRowLayout={isOut ? undefined : onRowLayout}
      isOut={isOut}
      peekOpacity={isOut ? 0 : peekOpacity}
      style={
        isOut
          ? { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -dir * screenW] }) }] }
          : { opacity: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [dir * screenW, 0] }) }] }
      }
    />
  );

  return (
    <View style={styles.fill} testID={testID} {...pan.panHandlers}>
      {outgoing && layer(outgoing.page, true)}
      {layer(page, false)}
      {hasPrev && (
        <Animated.View
          pointerEvents="none"
          testID="page-hint-prev"
          style={[styles.hintPill, styles.hintLeft, { opacity: hintOpacity, transform: [{ translateX: prevShift }] }]}
        >
          <BackIcon size={20} color={theme.colors.ink} />
        </Animated.View>
      )}
      {hasNext && (
        <Animated.View
          pointerEvents="none"
          testID="page-hint-next"
          style={[styles.hintPill, styles.hintRight, { opacity: hintOpacity, transform: [{ translateX: nextShift }, { rotate: '180deg' }] }]}
        >
          <BackIcon size={20} color={theme.colors.ink} />
        </Animated.View>
      )}
      {hasPages && (
        <View pointerEvents="none" testID="page-dots" style={styles.dotsBar}>
          {Array.from({ length: count }, (_, i) => (
            <View key={i} style={[styles.dot, i === page ? styles.dotActive : styles.dotIdle]} />
          ))}
        </View>
      )}
    </View>
  );
}

interface PageLayerProps<T> {
  page: number;
  items: T[];
  renderItem(item: T, index: number): React.ReactNode;
  hasPages: boolean;
  screenW: number;
  /** Bề rộng hàng đủ 3 thẻ chuẩn (0 = chưa đo). */
  fullRowW: number;
  /** Chỉ lớp đang hiện ('in') nhận; PageLayer chỉ gọi khi trang có đúng PAGE_SIZE thẻ. */
  onRowLayout?(w: number): void;
  /** Lớp đang trượt ra: ẩn khỏi accessibility, không nhận chạm, không gắn testID gợi ý. */
  isOut: boolean;
  peekOpacity: Animated.AnimatedInterpolation<number> | number;
  style: object;
}

const HIDDEN = { pointerEvents: 'none' as const, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

function PageLayer<T>({ page, items, renderItem, hasPages, screenW, fullRowW, onRowLayout, isOut, peekOpacity, style }: PageLayerProps<T>) {
  const shown = pageItems(items, page);
  const hasNext = page < pageCount(items.length) - 1;
  const hasPrev = page > 0;
  const nextIndex = nextPage(page, items.length) * PAGE_SIZE;
  // Thẻ cuối của trang trước (luôn đủ thẻ vì không phải trang cuối).
  const prevIndex = Math.min(prevPage(page, items.length) * PAGE_SIZE + PAGE_SIZE - 1, items.length - 1);
  const gap = theme.touch.gap;
  // Bề rộng thẻ gợi ý đo CỤC BỘ (chỉ dùng ước lượng khi chưa đo được hàng đủ thẻ, vd mở thẳng ở trang cuối ngắn).
  const [ownW, setOwnW] = useState(0);
  const rowW = fullRowW > 0 ? fullRowW : ownW > 0 ? PAGE_SIZE * ownW + (PAGE_SIZE - 1) * gap : 0;
  const rowLeft = (screenW - rowW) / 2;
  const peekLayout = (e: { nativeEvent: { layout: { width: number } } }) => setOwnW(Math.round(e.nativeEvent.layout.width));
  return (
    // needsOffscreenAlphaCompositing: khi lớp đang mờ, Android vẽ bóng đổ của thẻ thành hình bát giác nếu không gộp lớp trước.
    <Animated.View style={[styles.layer, style]} needsOffscreenAlphaCompositing {...(isOut ? HIDDEN : {})}>
      <View
        style={styles.row}
        testID={isOut ? undefined : 'page-row'}
        onLayout={
          onRowLayout && shown.length === PAGE_SIZE ? (e) => onRowLayout(Math.round(e.nativeEvent.layout.width)) : undefined
        }
      >
        {shown.map((it, i) => (
          <React.Fragment key={page * PAGE_SIZE + i}>{renderItem(it, page * PAGE_SIZE + i)}</React.Fragment>
        ))}
      </View>
      {hasPages && (
        // Thẻ gợi ý nằm ngay ngoài hàng 3 thẻ chuẩn (hàng căn giữa), bị mép màn hình cắt ~1/3.
        // Neo theo cạnh hàng chuẩn: trái dùng `right` (không cần biết bề rộng thẻ), phải dùng `left`.
        <>
          {hasPrev && (
            <Animated.View
              {...HIDDEN}
              needsOffscreenAlphaCompositing
              testID={isOut ? undefined : 'page-peek-left'}
              onLayout={peekLayout}
              style={[styles.peek, { opacity: peekOpacity }, rowW > 0 ? { right: screenW - (rowLeft - gap) } : { left: -screenW }]}
            >
              {renderItem(items[prevIndex], prevIndex)}
            </Animated.View>
          )}
          {hasNext && (
            <Animated.View
              {...HIDDEN}
              needsOffscreenAlphaCompositing
              testID={isOut ? undefined : 'page-peek'}
              onLayout={peekLayout}
              style={[styles.peek, { opacity: peekOpacity }, { left: rowW > 0 ? rowLeft + rowW + gap : screenW }]}
            >
              {renderItem(items[nextIndex], nextIndex)}
            </Animated.View>
          )}
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  peek: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.touch.gap },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  fill: { overflow: 'hidden', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  hintPill: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 253, 245, 0.85)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5C3D1E',
    shadowOpacity: 0.14,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  hintLeft: { left: 10 },
  hintRight: { right: 10 },
  dotsBar: {
    position: 'absolute',
    bottom: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 253, 245, 0.78)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.9)',
  },
  dot: { height: 7, borderRadius: 4 },
  dotActive: { width: 18, backgroundColor: theme.colors.primary },
  dotIdle: { width: 7, backgroundColor: 'rgba(58, 46, 31, 0.22)' },
});
