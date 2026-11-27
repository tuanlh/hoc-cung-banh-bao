import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing } from 'react-native';
import { useSessionState } from '../../../core/session-timer';
import { useScreenEntered, type Paging } from '../../../core/ui-kit';
import { clearAutoAdvance, peekAutoAdvance } from './pageMemory';

/** Chờ trên trang vừa xong (bé nhìn thấy sao của mình) rồi mới lật. Tính từ lúc màn vào hẳn. */
export const AUTO_ADVANCE_DELAY_MS = 1600;
/** Thời lượng lật tự động: chậm hơn vuốt tay để mắt bé bám theo được. */
export const AUTO_SLIDE_MS = 750;
/** Sao của các thẻ trên trang vừa xong nhún lần lượt từ trái sang. */
export const STAR_WAVE_DELAY_MS = 200;
export const STAR_WAVE_MS = 1100;
/** Giữ khoá chạm thêm một chút sau khi trang đã dừng. */
const SETTLE_MS = 120;

type Phase = 'off' | 'waiting' | 'sliding';

function useAppActive(): boolean {
  const [active, setActive] = useState(() => AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub?.remove();
  }, []);
  return active;
}

/**
 * Bé vừa học xong bài cuối cùng còn thiếu của một trang: quay về thấy trang đó (sao nhún lần lượt) rồi app tự lật sang
 * trang kế. Bé vuốt hoặc mở bài trong lúc chờ thì thôi (làm theo bé). Không chạy khi máy đang khoá giờ chơi hay app ở nền.
 */
export function useAutoAdvance(topicId: string, paging: Paging, isPageComplete: (page: number) => boolean) {
  // Quyết một lần lúc dựng màn: có phải vừa quay về từ bài làm trang này hoàn thành không.
  const [plan] = useState(() => {
    const p = peekAutoAdvance(topicId);
    const ok = !!p && p.page === paging.page && !p.wasComplete && p.page < paging.count - 1 && isPageComplete(p.page);
    return ok ? p : null;
  });
  const [phase, setPhase] = useState<Phase>(plan ? 'waiting' : 'off');
  /** Đang lật: chạm vào thẻ đang chạy không được tính (tránh mở nhầm bài). Ref để chặn ngay trong cùng khung hình. */
  const sliding = useRef(false);
  const entered = useScreenEntered();
  const appActive = useAppActive();
  const locked = useSessionState() === 'locked';
  /** Đang chờ lật và bé thật sự nhìn thấy màn: chỉ lúc này sao mới nhún. */
  const waving = phase === 'waiting' && entered && appActive && !locked;
  // Mỗi lần nhún một giá trị mới: giá trị native của lần bị dừng giữa chừng về JS muộn, không được dính sang lần sau.
  // eslint-disable-next-line
  const wave = useMemo(() => new Animated.Value(0), [waving]);
  const next = useRef(paging.next);
  next.current = paging.next;

  useEffect(() => {
    if (!plan) clearAutoAdvance(topicId);
  }, [plan, topicId]);

  useEffect(() => {
    if (!waving) return undefined;
    const anim = Animated.timing(wave, { toValue: 1, delay: STAR_WAVE_DELAY_MS, duration: STAR_WAVE_MS, easing: Easing.linear, useNativeDriver: true });
    anim.start();
    const t = setTimeout(() => {
      clearAutoAdvance(topicId);
      sliding.current = true;
      setPhase('sliding');
      next.current({ durationMs: AUTO_SLIDE_MS });
    }, AUTO_ADVANCE_DELAY_MS);
    return () => {
      clearTimeout(t);
      anim.stop();
    };
  }, [waving, topicId, wave]);

  useEffect(() => {
    if (phase !== 'sliding') return undefined;
    const t = setTimeout(() => {
      sliding.current = false;
      setPhase('off');
    }, AUTO_SLIDE_MS + SETTLE_MS);
    return () => clearTimeout(t);
  }, [phase]);

  const cancel = useCallback(() => {
    if (sliding.current) return;
    clearAutoAdvance(topicId);
    setPhase('off');
  }, [topicId]);

  return {
    /** Lần dựng màn này là để khoe trang vừa xong rồi lật: không đọc lại lời giới thiệu chủ đề. */
    planned: !!plan,
    /**
     * Trang đang khoe sao (undefined khi không nhún). Dừng giữa chừng thì bỏ hẳn hiệu ứng thay vì đặt lại giá trị:
     * trên Android, giá trị lúc dừng của hiệu ứng native về muộn và ghi đè mọi lần đặt lại.
     */
    wavePage: waving ? plan?.page : undefined,
    wave,
    isSliding: phase === 'sliding',
    slidingRef: sliding,
    cancel,
  };
}
