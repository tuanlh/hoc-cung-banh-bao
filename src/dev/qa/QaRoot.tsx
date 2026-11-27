import React, { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { ReduceMotion, ReducedMotionConfig } from 'react-native-reanimated';
import { parseQaUrl, qaEvent, type QaLaunch } from '../../core/qa';
import { Rest } from '../../features/child-zone/rest';
import { QaGallery } from './QaGallery';
import { ScreenMarker } from './ScreenMarker';
import { applyLaunch, type QaLaunchState, type QaTarget } from './launch';
import { screenMarkerId, type ParentFlow } from './screens';

/*
 * Marker màn (hiện trong `maestro hierarchy`, 1x1 trong suốt, hiện sau khi màn mount + ~500ms ổn định):
 *   route Splash       -> screen-splash
 *   route Lobby        -> screen-lobby        (testID cũ giữ nguyên: lobby)
 *   route Topic        -> screen-topic
 *   route Game         -> screen-game         (cũ: game-host)
 *   route Celebration  -> screen-celebration  (cũ: celebration)
 *   route Album        -> screen-album
 *   Rest (overlay QA hoặc hết giờ chơi) -> screen-rest (cũ: rest-screen)
 *   Khu phụ huynh (gate hoặc zone)      -> screen-parent
 *   overlay gallery    -> screen-gallery      (cũ: qa-gallery)
 *   overlay unsupported-> screen-unsupported  (cũ: qa-unsupported)
 *   route 'Transition' (chưa có; khi LessonPlayer T096 dùng TransitionScreen) -> screen-transition;
 *     bản thân TransitionScreen sẽ có testID `screen-transition-lesson`.
 * Ưu tiên khi nhiều lớp: overlay QA > phụ huynh > hết giờ (Rest) > route.
 * Mỗi lần marker hiện phát `QA_EVT ready {screen, marker}`.
 * Deep link `round`: App.tsx (GameScreen) truyền `startRound` cho GameHost; find-it và pop-balloons hỗ trợ, game khác bỏ qua.
 */

export interface QaRootProps {
  initial: QaLaunchState | null;
  /** Tên route hiện tại (từ NavigationContainer). */
  route?: string;
  parent?: ParentFlow;
  /** Hết giờ chơi (Rest đè lên). */
  locked?: boolean;
  /** Điều hướng thẳng tới route (App cung cấp). */
  navigate(name: 'Lobby' | 'Game' | 'Celebration' | 'Album' | 'Topic' | 'TeacherCall', params?: { lessonId: string } | { topicId: string }): void;
  children: React.ReactNode;
}

type Overlay = 'gallery' | 'rest' | { unsupported: string } | null;

const overlayOf = (t: QaTarget | undefined): Overlay =>
  !t ? null : t.kind === 'gallery' ? 'gallery' : t.kind === 'rest' ? 'rest' : t.kind === 'unsupported' ? { unsupported: t.reason } : null;

/** Bao ngoài app ở chế độ QA: ReducedMotion, overlay (gallery/rest/không hỗ trợ), nhận deep link khi app đang chạy. */
export function QaRoot({ initial, route, parent = null, locked = false, navigate, children }: QaRootProps) {
  const [anim, setAnim] = useState(initial?.launch.anim ?? 'real');
  const [overlay, setOverlay] = useState<Overlay>(overlayOf(initial?.target));

  // transition: bắt đầu ở Lobby rồi tự chuyển sang Album để có một lần chuyển màn.
  useEffect(() => {
    if (initial?.target.kind !== 'transition') return undefined;
    const id = setTimeout(() => navigate('Album'), 800);
    return () => clearTimeout(id);
  }, [initial, navigate]);

  const run = useCallback(
    (launch: QaLaunch) => {
      const st = applyLaunch(launch);
      setAnim(launch.anim);
      setOverlay(overlayOf(st.target));
      if (st.target.kind === 'route') navigate(st.target.name, st.target.params);
      else {
        navigate('Lobby');
        if (st.target.kind === 'transition') setTimeout(() => navigate('Album'), 800);
      }
      qaEvent('qa_launch', { screen: launch.screen, lesson: launch.lesson, game: launch.game, scenario: launch.scenario });
    },
    [navigate],
  );

  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      const l = parseQaUrl(url);
      if (l) run(l);
    });
    return () => sub.remove();
  }, [run]);

  return (
    <View style={styles.root}>
      {anim === 'off' && <ReducedMotionConfig mode={ReduceMotion.Always} />}
      {children}
      {overlay === 'gallery' && <QaGallery onLaunch={(p) => run({ round: 0, anim: 'off', time: 1, hints: 'on', limit: 'on', persist: false, ...p })} />}
      {overlay === 'rest' && (
        <View style={StyleSheet.absoluteFill}>
          <Rest onOpenParent={() => undefined} />
        </View>
      )}
      {overlay !== null && typeof overlay === 'object' && (
        <View style={[StyleSheet.absoluteFill, styles.unsupported]} testID="qa-unsupported">
          <Text style={styles.txt}>{overlay.unsupported}</Text>
        </View>
      )}
      <ScreenMarker
        id={screenMarkerId({
          route,
          overlay: overlay === null ? null : typeof overlay === 'object' ? 'unsupported' : overlay,
          parent,
          locked,
        })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  unsupported: { backgroundColor: '#FFF8E7', alignItems: 'center', justifyContent: 'center' },
  txt: { fontSize: 24, fontWeight: '700', color: '#3A2A00' },
});
