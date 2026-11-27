/** Ánh xạ route/overlay hiện tại -> testID marker màn (chỉ chế độ QA). Thuần, có test ở tests/unit/qa/screens.test.ts. */
export const ROUTE_MARKERS: Readonly<Record<string, string>> = {
  Splash: 'screen-splash',
  Lobby: 'screen-lobby',
  Topic: 'screen-topic',
  Game: 'screen-game',
  Celebration: 'screen-celebration',
  Album: 'screen-album',
  TeacherCall: 'screen-teacher-call',
  // Route 'Transition' chưa tồn tại: TransitionScreen (features/lesson) sẽ dùng khi LessonPlayer (T096) nối vào.
  Transition: 'screen-transition',
};

export type ParentFlow = null | 'gate' | 'zone';

export interface ScreenInput {
  /** Tên route hiện tại của NavigationContainer (undefined nếu chưa sẵn sàng). */
  route?: string;
  /** Overlay do QaRoot vẽ. */
  overlay: 'gallery' | 'rest' | 'unsupported' | null;
  /** Khu phụ huynh (App state). */
  parent: ParentFlow;
  /** Hết giờ chơi: Rest đè lên mọi màn. */
  locked: boolean;
}

/** Trả testID marker; ưu tiên overlay > khu phụ huynh > hết giờ > route. undefined = chưa có màn. */
export function screenMarkerId(i: ScreenInput): string | undefined {
  if (i.overlay === 'gallery') return 'screen-gallery';
  if (i.overlay === 'unsupported') return 'screen-unsupported';
  if (i.overlay === 'rest') return 'screen-rest';
  if (i.parent !== null) return 'screen-parent'; // gate và zone đều là 'screen-parent'
  if (i.locked) return 'screen-rest';
  return i.route ? ROUTE_MARKERS[i.route] : undefined;
}
