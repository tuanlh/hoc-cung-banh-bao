import { useMemo, useRef } from 'react';
import { Animated, StatusBar } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { createOrientationController, FADE_MS, type OrientationDeps } from './orientationController';

const KEEP_AWAKE_TAG = 'teacher-call';

/** Hook: enterPortrait/restoreLandscape + giá trị mờ đen cho CallTransition. Bố cục màn gọi đi theo hình dạng cửa sổ (CallScreen). */
export function useCallOrientation() {
  const opacity = useRef(new Animated.Value(0)).current;
  const controller = useMemo(() => {
    const deps: OrientationDeps = {
      lockPortrait: () => ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP),
      lockLandscape: () => ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE),
      isPortrait: async () => {
        const o = await ScreenOrientation.getOrientationAsync();
        return o === ScreenOrientation.Orientation.PORTRAIT_UP || o === ScreenOrientation.Orientation.PORTRAIT_DOWN;
      },
      onOrientationChange: (cb) => {
        const sub = ScreenOrientation.addOrientationChangeListener(cb);
        return () => ScreenOrientation.removeOrientationChangeListener(sub);
      },
      applyImmersive: async () => {
        StatusBar.setHidden(true);
        await NavigationBar.setVisibilityAsync('hidden');
      },
      keepAwake: (on) => {
        if (on) void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
        else void deactivateKeepAwake(KEEP_AWAKE_TAG);
      },
      fade: (black) => new Promise<void>((resolve) => {
        Animated.timing(opacity, { toValue: black ? 1 : 0, duration: FADE_MS, useNativeDriver: true }).start(() => resolve());
      }),
      log: (m) => console.warn(m),
    };
    return createOrientationController(deps);
  }, [opacity]);
  return useMemo(() => ({
    opacity,
    enterPortrait: () => controller.enterPortrait(),
    restoreLandscape: () => controller.restoreLandscape(),
    reapplyImmersive: () => controller.reapplyImmersive(),
    isPortraitMode: () => controller.inPortraitMode,
  }), [controller, opacity]);
}
