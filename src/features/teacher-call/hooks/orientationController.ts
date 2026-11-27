/** Điều khiển xoay dọc/ngang cho cuộc gọi (T289). Phụ thuộc được tiêm vào để test không cần native. */
export const PORTRAIT_TIMEOUT_MS = 1500;
export const FADE_MS = 250;

export interface OrientationDeps {
  lockPortrait(): Promise<void>;
  lockLandscape(): Promise<void>;
  isPortrait(): Promise<boolean>;
  /** Đăng ký nghe đổi hướng; trả hàm huỷ. */
  onOrientationChange(cb: () => void): () => void;
  applyImmersive(): Promise<void>;
  keepAwake(on: boolean): void;
  /** Mờ đen (true) hoặc mờ ra (false). */
  fade(black: boolean): Promise<void>;
  log(msg: string): void;
}

export type EnterResult = 'ok' | 'fallback';

export function createOrientationController(d: OrientationDeps) {
  let entered = false;

  const waitPortrait = (): Promise<boolean> =>
    new Promise((resolve) => {
      let done = false;
      let off: (() => void) | undefined;
      const finish = (v: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        off?.();
        resolve(v);
      };
      const check = () => {
        d.isPortrait().then((p) => { if (p) finish(true); }, () => undefined);
      };
      const timer = setTimeout(() => finish(false), PORTRAIT_TIMEOUT_MS);
      try { off = d.onOrientationChange(check); } catch { /* bỏ qua, còn timeout */ }
      check();
    });

  return {
    get inPortraitMode() { return entered; },
    /** Áp lại immersive sau khi quay lại từ nền (chỉ khi đang ở chế độ cuộc gọi). */
    async reapplyImmersive(): Promise<void> {
      if (!entered) return;
      try { await d.applyImmersive(); } catch (e) { d.log(`[teacher-call] immersive lỗi: ${String(e)}`); }
    },
    /** Mờ đen → khoá dọc → chờ cửa sổ dọc (≤1,5 s) → immersive + giữ sáng → mờ vào. Không bao giờ ném lỗi. */
    async enterPortrait(): Promise<EnterResult> {
      let result: EnterResult = 'ok';
      try {
        await d.fade(true);
        entered = true; // từ lúc gọi lock, mọi đường kết thúc phải khôi phục ngang
        await d.lockPortrait();
        if (!(await waitPortrait())) {
          d.log('[teacher-call] không xoay dọc được sau 1,5 s -> phát ở bố cục theo cửa sổ');
          result = 'fallback';
        }
      } catch (e) {
        d.log(`[teacher-call] lockAsync(PORTRAIT_UP) lỗi: ${String(e)}`);
        result = 'fallback';
      }
      try { await d.applyImmersive(); d.keepAwake(true); } catch (e) { d.log(`[teacher-call] immersive lỗi: ${String(e)}`); }
      try { await d.fade(false); } catch { /* bỏ qua */ }
      return result;
    },
    /** Một điểm khôi phục cho mọi nhánh kết thúc. Idempotent; thử lại 1 lần nếu lỗi. */
    async restoreLandscape(): Promise<void> {
      if (!entered) return;
      try {
        try { await d.fade(true); } catch { /* bỏ qua */ }
        try {
          await d.lockLandscape();
        } catch (e) {
          d.log(`[teacher-call] lockAsync(LANDSCAPE) lỗi, thử lại: ${String(e)}`);
          try { await d.lockLandscape(); } catch (e2) { d.log(`[teacher-call] khoá ngang lần 2 lỗi: ${String(e2)}`); }
        }
        try { await d.applyImmersive(); } catch { /* bỏ qua */ }
      } finally {
        entered = false;
        try { d.keepAwake(false); } catch { /* bỏ qua */ }
        try { await d.fade(false); } catch { /* bỏ qua */ }
      }
    },
  };
}
