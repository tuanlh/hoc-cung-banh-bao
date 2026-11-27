import React, { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import { useKeepAwake } from 'expo-keep-awake';
import * as NavigationBar from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { AudioManager, configureAudioMode } from '../core/audio';
import { content } from '../core/content';
import { applyDevLaunchArgs, useSessionClock, useSessionState } from '../core/session-timer';
import { useSettings } from '../core/storage/settings';
import { ScreenTransition, StageViewport, setTapSfx, setTransitionDirection, theme } from '../core/ui-kit';
import { Celebration } from '../features/child-zone/celebration';
import { Lobby } from '../features/child-zone/lobby';
import { Rest } from '../features/child-zone/rest';
import { Splash } from '../features/child-zone/splash';
import { StickerAlbum } from '../features/child-zone/sticker-album';
import { TopicMap, resetTopicPage } from '../features/child-zone/topic';
import { getCall } from '../core/teacher-call/manifest';
import { setCameraDecisionUi } from '../features/teacher-call';
import { TeacherCallFlow } from '../features/teacher-call/TeacherCallFlow';
import { ParentGate } from '../features/parent-zone/gate';
import { ParentZone } from '../features/parent-zone/settings';
import { ConsentScreen } from '../features/parent-zone/teacher-call';
import { LessonPlayer } from '../features/lesson';
import '../games'; // đăng ký các game vào registry
import { ErrorBoundary } from './ErrorBoundary';
import { backTarget, type RootStackParamList } from './navigation';
import { registerExtensions } from './registerExtensions';

registerExtensions(); // cuộc gọi cô giáo (LessonEndExtension) — đăng ký một lần khi nạp app-shell
setCameraDecisionUi({ ParentGate, ConsentScreen });

import { qaEvent } from '../core/qa';
import { qaRuntime } from '../core/qa/runtime';
import type { QaLaunchState } from '../dev/qa';

// Mã QA (deep link banhbao://qa, gallery, fixtures) chỉ nạp khi cờ QA bật; bản phát hành thường loại bỏ nhánh này.
const qa: typeof import('../dev/qa') | undefined =
  __DEV__ || process.env.EXPO_PUBLIC_E2E === '1' ? require('../dev/qa') : undefined; // viết inline để Metro loại nhánh chết (T149)

const Stack = createNativeStackNavigator<RootStackParamList>();
export const navRef = createNavigationContainerRef<RootStackParamList>();

/** Chặn nút Back hệ thống ở toàn app: không làm gì cả (bé không thể thoát). */
export function installBackBlock(): () => void {
  const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
  return () => sub.remove();
}

/** Ẩn lại thanh điều hướng (không đụng tới khoá hướng: cuộc gọi cô giáo đang giữ hướng dọc). */
function hideSystemBars() {
  void Promise.resolve(NavigationBar.setVisibilityAsync('hidden')).catch(() => {});
}

async function enterImmersive() {
  try {
    await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    await NavigationBar.setVisibilityAsync('hidden');
  } catch {
    // thiết bị không hỗ trợ: bỏ qua
  }
}

/** Chỉ QA truyền vòng bắt đầu; bản thường luôn undefined. */
function GameScreen({ lessonId, onComplete, onExit, onBack }: { lessonId: string; onComplete(): void; onExit(): void; onBack(): void }) {
  const startRound = qa ? qaRuntime.round : undefined;
  return <LessonPlayer lessonId={lessonId} onDone={onComplete} onExit={onExit} onBack={onBack} startRound={startRound} />;
}

/** Phòng thủ khi màn TeacherCall được mở với chủ đề không có cuộc gọi: ghi log + thoát ngay, không treo màn trống. */
function MissingCallFallback({ topicId, onDone }: { topicId: string; onDone(): void }) {
  const doneRef = React.useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    console.warn(`[teacher-call] Không tìm thấy cuộc gọi cho chủ đề "${topicId}"`);
    doneRef.current();
  }, [topicId]);
  return <View style={styles.root} />;
}

type ParentFlow = null | 'gate' | 'zone';

function Screens({ openParent }: { openParent(): void }) {
  // Luôn reset về một route duy nhất: stack không bao giờ sâu hơn 1 nên nút Back hệ thống không có gì để pop
  // (react-native-screens xử lý Back ở native, BackHandler JS không đủ trên Android mới).
  const go = (name: keyof RootStackParamList, params?: object, dir: 1 | -1 = 1) => {
    setTransitionDirection(dir);
    (navRef.reset as (s: object) => void)({ index: 0, routes: [{ name, params }] });
  };
  const home = () => go('Lobby', undefined, -1);
  const back = (name: keyof RootStackParamList, params?: object) => () => {
    const t = backTarget(name, params, (lessonId) => content.lesson(lessonId).topicId);
    if (t) go(t.name, t.params, -1);
  };
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      // Hiệu ứng chuyển màn do <ScreenTransition> (JS Animated) đảm nhiệm: animation native không chắc chạy với navigation.reset.
      screenOptions={{ headerShown: false, gestureEnabled: false, animation: 'none', contentStyle: { backgroundColor: theme.colors.bg } }}
    >
      <Stack.Screen name="Splash">
        {() => <ScreenTransition><Splash onDone={() => go('Lobby')} /></ScreenTransition>}
      </Stack.Screen>
      <Stack.Screen name="Lobby">
        {() => (
          <ScreenTransition>
            <Lobby onOpenTopic={(topicId) => { resetTopicPage(topicId); go('Topic', { topicId }); }} onOpenAlbum={() => go('Album')} onOpenParent={openParent} />
          </ScreenTransition>
        )}
      </Stack.Screen>
      <Stack.Screen name="Topic">
        {({ route }) => (
          <ScreenTransition>
            <TopicMap
              topicId={route.params.topicId}
              onPlay={(lessonId) => go('Game', { lessonId })}
              onCall={(topicId) => go('TeacherCall', { topicId })}
              onHome={home}
              onBack={back('Topic', route.params)}
            />
          </ScreenTransition>
        )}
      </Stack.Screen>
      <Stack.Screen name="Game">
        {({ route }) => {
          const { lessonId } = route.params;
          return (
            <ScreenTransition>
              <GameScreen
                lessonId={lessonId}
                onComplete={() => go('Celebration', { lessonId })}
                onExit={home}
                onBack={back('Game', route.params)}
              />
            </ScreenTransition>
          );
        }}
      </Stack.Screen>
      <Stack.Screen name="Celebration">
        {({ route }) => {
          const { lessonId } = route.params;
          return (
            <ScreenTransition>
              <Celebration lessonId={lessonId} onDone={back('Celebration', route.params)} onHome={home} />
            </ScreenTransition>
          );
        }}
      </Stack.Screen>
      <Stack.Screen name="TeacherCall">
        {({ route }) => {
          const call = getCall(route.params.topicId);
          const done = back('TeacherCall', route.params);
          return call ? (
            <TeacherCallFlow call={call} onDone={done} ParentGate={ParentGate} ConsentScreen={ConsentScreen} />
          ) : (
            <MissingCallFallback topicId={route.params.topicId} onDone={done} />
          );
        }}
      </Stack.Screen>
      <Stack.Screen name="Album">
        {() => (
          <ScreenTransition>
            <StickerAlbum onHome={home} onBack={back('Album')} />
          </ScreenTransition>
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

export default function App() {
  useKeepAwake();
  useSessionClock();
  const [fontsLoaded] = useFonts({
    Baloo2_800ExtraBold: require('../../assets/fonts/Baloo2_800ExtraBold.ttf'),
    Nunito_700Bold: require('../../assets/fonts/Nunito_700Bold.ttf'),
  });
  const [parent, setParent] = useState<ParentFlow>(null);
  // undefined = đang đọc deep link QA; null = không có deep link QA.
  const [qaLaunch, setQaLaunch] = useState<QaLaunchState | null | undefined>(qa ? undefined : null);
  const [qaRouteName, setQaRoute] = useState<string | undefined>(undefined); // chỉ dùng ở chế độ QA (marker màn)
  const sessionState = useSessionState();
  const { musicEnabled, musicVolume, voiceVolume } = useSettings();

  useEffect(() => {
    enterImmersive();
    configureAudioMode();
    AudioManager.preload(['sfx/tap', 'sfx/swipe'], true); // âm chạm dùng ở mọi màn: dựng sẵn, giữ suốt phiên
    setTapSfx(() => {
      AudioManager.play('sfx/tap', { channel: 'sfx' });
    });
    applyDevLaunchArgs();
    qa?.loadQaLaunch().then(setQaLaunch, () => setQaLaunch(null));
    // Cuộc gọi đến / về màn hình chính: dừng mọi âm thanh đang phát.
    const appSub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') AudioManager.stopAll();
    });
    return () => appSub.remove();
  }, []);

  // Phải đăng ký SAU khi NavigationContainer mount (listener đăng ký sau được gọi trước),
  // nếu không react-navigation sẽ pop màn hình khi bấm Back.
  useEffect(() => {
    if (!fontsLoaded) return undefined;
    return installBackBlock();
  }, [fontsLoaded]);

  useEffect(() => {
    AudioManager.setVolumes({ music: musicEnabled ? musicVolume : 0, voice: voiceVolume });
  }, [musicEnabled, musicVolume, voiceVolume]);

  const closeParent = useCallback(() => setParent(null), []);
  const openGate = useCallback(() => setParent('gate'), []);
  const passGate = useCallback(() => setParent('zone'), []);

  const qaNavigate = useCallback((name: keyof RootStackParamList, params?: object) => {
    setTransitionDirection(1);
    if (navRef.isReady()) (navRef.reset as (s: object) => void)({ index: 0, routes: [{ name, params }] });
  }, []);

  if (!fontsLoaded || qaLaunch === undefined) return <View style={styles.root} />;

  const qaRoute = qaLaunch?.target.kind === 'route' ? qaLaunch.target : undefined;
  // Deep link QA: mở thẳng màn yêu cầu (gallery/rest/transition/không hỗ trợ bắt đầu từ Lobby, overlay do QaRoot vẽ).
  const initialState = qaLaunch
    ? { index: 0, routes: [{ name: qaRoute?.name ?? 'Lobby', params: qaRoute?.params }] }
    : undefined;

  const tree = (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
      <StatusBar hidden />
      {/* Mọi màn (kể cả lớp phủ nghỉ / phụ huynh) dàn trên sân khấu ảo: một giao diện cho mọi cỡ màn. */}
      <StageViewport onResize={hideSystemBars}>
      <ErrorBoundary onReset={() => navRef.isReady() && navRef.reset({ index: 0, routes: [{ name: 'Lobby' }] })}>
        <NavigationContainer
          ref={navRef}
          initialState={initialState}
          onReady={() => {
            if (qa) setQaRoute(navRef.getCurrentRoute()?.name);
            qaEvent('nav_ready', { screen: qaLaunch?.launch.screen });
          }}
          onStateChange={qa ? () => setQaRoute(navRef.getCurrentRoute()?.name) : undefined}
        >
          <Screens openParent={openGate} />
        </NavigationContainer>
        {/* Hết giờ: ghi đè mọi màn của bé */}
        {sessionState === 'locked' && parent === null && (
          <View style={StyleSheet.absoluteFill}>
            <Rest onOpenParent={openGate} />
          </View>
        )}
        {parent === 'gate' && (
          <View style={StyleSheet.absoluteFill}>
            <ParentGate onPass={passGate} onFail={closeParent} />
          </View>
        )}
        {parent === 'zone' && (
          <View style={StyleSheet.absoluteFill}>
            <ParentZone onClose={closeParent} />
          </View>
        )}
      </ErrorBoundary>
      </StageViewport>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
  return qa ? (
    <qa.QaRoot initial={qaLaunch} route={qaRouteName} parent={parent} locked={sessionState === 'locked'} navigate={qaNavigate}>
      {tree}
    </qa.QaRoot>
  ) : tree;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: theme.colors.bg } });
