// Mock native modules dùng chung cho unit test.
const mockStore = new Map<string, string>();
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: (k: string) => mockStore.get(k),
    set: (k: string, v: string) => void mockStore.set(k, v),
    remove: (k: string) => mockStore.delete(k),
    clearAll: () => mockStore.clear(),
  }),
}));
beforeEach(() => mockStore.clear());

// expo-camera: mock dùng chung. Test chỉnh trạng thái qua require('expo-camera').__state.
jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  const state: { permission: unknown; available: boolean; request: jest.Mock } = {
    permission: { granted: false, canAskAgain: true, status: 'undetermined' },
    available: true,
    request: jest.fn(async () => state.permission),
  };
  const CameraView = Object.assign(
    (props: Record<string, unknown>) => React.createElement(View, { testID: 'camera-view', ...props }),
    { isAvailableAsync: jest.fn(async () => state.available) },
  );
  // Giống thư viện thật: MỖI nơi gọi hook giữ trạng thái quyền riêng (đọc lúc dựng), chỉ đổi khi chính nó get/request.
  const useCameraPermissions = () => {
    const [status, setStatus] = React.useState(state.permission);
    const get = React.useCallback(async () => { setStatus(state.permission); return state.permission; }, []);
    const request = React.useCallback(async () => { const r = await state.request(); setStatus(r); return r; }, []);
    return [status, request, get];
  };
  return { __state: state, CameraView, useCameraPermissions };
});

// Reanimated + Skia là lớp native: unit test dựng bằng View thường, mọi chuyển động đứng yên.
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View } = require('react-native');
  const same = <T,>(v: T) => v;
  return {
    __esModule: true,
    default: { View },
    View,
    ReduceMotion: { Never: 'never', Always: 'always', System: 'system' },
    ReducedMotionConfig: () => null,
    Easing: { linear: same, cubic: same, quad: same, sin: same, in: same, out: same, inOut: same },
    cancelAnimation: () => {},
    useSharedValue: (init: unknown) => React.useRef({ value: init }).current,
    useDerivedValue: (fn: () => unknown) => ({ value: fn() }),
    useAnimatedStyle: (fn: () => object) => fn(),
    useFrameCallback: () => ({ setActive: () => {} }),
    withTiming: same,
    withSpring: same,
    withRepeat: same,
    withSequence: (...v: unknown[]) => v[v.length - 1],
  };
});
jest.mock('@shopify/react-native-skia', () => {
  const Nothing = () => null;
  return { __esModule: true, Canvas: Nothing, Circle: Nothing, DashPathEffect: Nothing, Group: Nothing, LinearGradient: Nothing, Path: Nothing, Rect: Nothing, vec: (x: number, y: number) => ({ x, y }) };
});
