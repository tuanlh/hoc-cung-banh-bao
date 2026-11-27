import React, { useEffect, useRef, useState } from 'react';
import { Animated as RNAnimated, Easing, Image, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import type { ViewHandle } from '../../core/guidance';
import { QA, qaTargetIds } from '../../core/qa';
import { BigTouchable } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { playableItems } from '../engine/ItemSprite';
import { Actor, Burst, DragActor, Face, sceneAnimated, SceneImage, useListenRounds, useStage, Wiggle, Zone, type DragCommand, type Point } from '../engine/scene';
import { fishingLayout, HANG, lineEnd, SWIM, type FishingLayout } from './layout';

export { fishingLayout, SWIM } from './layout';

export const paramsSchema = z.object({
  choices: z.union([z.literal(2), z.literal(3)]).default(3),
  rounds: z.number().int().min(1).max(4).default(3),
});
export type FishingParams = z.infer<typeof paramsSchema>;

export const PROMPT_REF = 'vi/prompt-fishing';
/** Các chặng của một lần câu trúng (ms): quăng dây, cá cắn, nhấc khỏi mặt nước, đưa vào xô, thả xuống. */
export const CAST_MS = 450;
export const BITE_MS = 160;
export const LIFT_MS = 320;
export const SWING_MS = 480;
export const DROP_MS = 320;
export const CATCH_MS = CAST_MS + BITE_MS + LIFT_MS + SWING_MS + DROP_MS;
/** Chạm nhầm cá: dây quăng tới, dừng một nhịp rồi thu về. */
export const MISS_HOLD_MS = 350;
export const RETURN_MS = 380;
/** Nghỉ một nhịp sau khi cá đã vào xô và lời đọc đã xong rồi mới đổi lượt; đủ lâu để phao kịp về chỗ. */
export const AFTER_MS = RETURN_MS + 60;

/** Mặt nước trong ảnh xô (tỉ lệ chiều cao) và chỗ cho từng đuôi cá, theo thứ tự câu được. */
const WATER_Y = 0.42;
const TAIL_SPOTS = [
  { x: 0.3, y: 0.15, rot: 90 },
  { x: 0.44, y: 0.18, rot: 108 },
  { x: 0.18, y: 0.19, rot: 72 },
  { x: 0.36, y: 0.21, rot: 100 },
];

const FISH = require('../../../assets/images/ui/fish.webp');
const ROD = require('../../../assets/images/ui/fishing-rod.webp');
const BOBBER = require('../../../assets/images/ui/bobber.webp');
const BUCKET = require('../../../assets/images/ui/bucket.webp');
const LAKE = require('../../../assets/backgrounds/scene-lake.webp');
/** Cầu gỗ nằm sát mép trái ảnh hồ (1600×900): màn hẹp hơn 16:9 vẫn phải thấy cầu cạnh cần câu và xô. */
export const LAKE_ANCHOR = { aspect: 16 / 9, x: 0 };
/** Cạnh biển chữ/hình so với vùng chạm: đủ nhỏ để vẫn thấy đầu và đuôi cá. */
const SIGN = 0.62;
/** Biển chữ phải đủ rộng để cặp rộng nhất ("W w" cỡ 40sp) nằm trên một dòng. */
export const GLYPH_SIGN_W = 94;
const GLYPH_SIGN_H = 58;

/** Cá mang biển hình/chữ. `hanging`: đầu quay lên, đang treo ở lưỡi câu. */
function FishArt({ item, size, speaking, hanging }: { item: LearningItem; size: number; speaking: boolean; hanging?: boolean }) {
  const pair = item.kind === 'letter';
  const side = Math.round(size * SIGN);
  const width = pair ? Math.max(GLYPH_SIGN_W, side) : side;
  const height = pair ? GLYPH_SIGN_H : side;
  // Cá đang bơi mang biển chữ dưới bụng để không che mắt (cá quay trái hay phải đều vậy).
  const down = pair && !hanging ? 0.52 : 0.16;
  return (
    <View style={[styles.art, { width: size, height: size }]}>
      {hanging && <Image source={FISH} style={[styles.hangBody, { width: size * 1.4, height: size * 1.15 }]} resizeMode="contain" />}
      <View testID={`fish-sign-${item.id}`} style={[styles.sign, { width, height, borderRadius: size * 0.2, marginTop: size * down }]}>
        <Face item={item} size={pair ? height - 8 : Math.round(side * 0.88)} width={pair ? width - 8 : undefined} card={false} highlight={speaking} />
      </View>
    </View>
  );
}

/** Phao đung đưa rất nhẹ quanh chỗ buộc dây (dây không bị lệch): gợi ý "cầm được". */
function Sway({ children }: { children: React.ReactNode }) {
  const t = useSharedValue(0);
  useFrameCallback((f) => {
    'worklet';
    t.value += Math.min(f.timeSincePreviousFrame ?? 16, 48);
  }, sceneAnimated());
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${6 * Math.sin(t.value / 520)}deg` }] }));
  return <Animated.View style={[styles.sway, style]}>{children}</Animated.View>;
}

/** Dây câu từ đầu cần tới đỉnh phao; đi theo phao từng khung hình. */
function useFishingLine(layout: FishingLayout) {
  const x = useSharedValue(layout.hook.x);
  const y = useSharedValue(layout.hook.y);
  const move = useRef((p: Point) => {
    x.value = p.x;
    y.value = p.y;
  }).current;
  const { tip, hookSize } = layout;
  const style = useAnimatedStyle(() => {
    const end = lineEnd({ x: x.value, y: y.value }, hookSize);
    const dx = end.x - tip.x;
    const dy = end.y - tip.y;
    return { width: Math.hypot(dx, dy), transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] };
  }, [tip.x, tip.y, hookSize]);
  return { move, style };
}

interface Catch {
  item: LearningItem;
  at: Point;
  /** cast: dây đang bay tới; hooked: cá đã treo ở lưỡi câu; dropped: cá đã vào xô. */
  phase: 'cast' | 'hooked' | 'dropped';
}

/**
 * Câu cá bên bờ hồ: cần câu cắm trên cầu gỗ, phao mồi treo ở đầu dây. Bé nghe tên rồi kéo phao tới con cá mang đúng
 * hình/chữ (hoặc chạm vào cá, dây quăng tới đó). Đúng: cá cắn câu, được kéo lên và thả vào xô. Sai: cá lắc đầu, dây
 * thu về; không mất gì.
 */
export function Fishing({ lesson, params, api, startRound }: GameProps<FishingParams>) {
  const items = React.useMemo(() => playableItems(lesson.items), [lesson.items]);
  /** Xong khi cá của lượt này đã nằm trong xô: lượt mới không được cắt ngang cảnh kéo cá. */
  const landing = useRef<{ done: Promise<void>; finish(): void } | null>(null);
  const { idx, round, picked, missed, pick, refFor } = useListenRounds({ api, items, rounds: params.rounds, choices: params.choices, promptRef: PROMPT_REF, startRound, afterMs: AFTER_MS, settled: () => landing.current?.done });
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const n = round?.choices.length ?? 1;
  const layout = React.useMemo(() => fishingLayout(stage.width, stage.height, n), [stage.width, stage.height, n]);
  const line = useFishingLine(layout);
  const lock = useRef<string | null>(null);
  const hookRef = useRef<ViewHandle | null>(null);
  const [command, setCommand] = useState<DragCommand | null>(null);
  const [caught, setCaught] = useState<Catch | null>(null);
  const [inBucket, setInBucket] = useState(0);
  const [splash, setSplash] = useState<(Point & { n: number }) | null>(null);
  /** Đang câu trúng hoặc đang thu dây: chưa cầm được phao. */
  const busy = useRef(false);
  /** Đã chọn đúng trong lượt này: chặn ngay cả trước khi màn kịp vẽ lại. */
  const won = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const drop = useRef(new RNAnimated.Value(0)).current;

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const later = (ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  };
  useEffect(() => clearTimers, []);
  useEffect(() => {
    clearTimers();
    // Sân đổi cỡ giữa chừng thì bỏ cảnh đang diễn, không để lượt chơi chờ mãi.
    landing.current?.finish();
    landing.current = null;
    busy.current = false;
    won.current = false;
    setCaught(null);
    setCommand(null);
    setSplash(null);
    drop.setValue(0);
    line.move(layout.hook);
    // eslint-disable-next-line
  }, [idx, layout]);

  /** Chạy đoạn câu trúng: dây tới cá → cá cắn → nhấc lên → đưa vào xô → thả → thu phao về. */
  const reelIn = (item: LearningItem, at: Point) => {
    clearTimers();
    busy.current = true;
    won.current = true;
    let finish = () => {};
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });
    landing.current = { done, finish };
    setCaught({ item, at, phase: 'cast' });
    setCommand({ ...layout.biteAt(at), ms: CAST_MS });
    later(CAST_MS, () => {
      setSplash({ ...at, n: 1 });
      setCaught({ item, at, phase: 'hooked' });
      api.say('sfx/pop', { channel: 'sfx' });
    });
    later(CAST_MS + BITE_MS, () => setCommand({ x: at.x, y: layout.liftY, ms: LIFT_MS }));
    later(CAST_MS + BITE_MS + LIFT_MS, () => {
      setCommand({ ...layout.overBucket, ms: SWING_MS });
      api.say('sfx/whoosh', { channel: 'sfx' });
    });
    later(CAST_MS + BITE_MS + LIFT_MS + SWING_MS, () => {
      RNAnimated.timing(drop, { toValue: 1, duration: DROP_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
    });
    later(CATCH_MS, () => {
      setCaught({ item, at, phase: 'dropped' });
      setInBucket((c) => c + 1);
      setSplash({ x: layout.bucket.x, y: layout.bucket.y - layout.bucket.size * 0.25, n: 2 });
      setCommand({ ...layout.hook, ms: RETURN_MS });
      finish();
    });
  };

  /** Chạm vào cá: bé chọn, dây quăng tới đúng con bé chạm. */
  const tap = (item: LearningItem, at: Point) => {
    if (!round || won.current || picked || caught || lock.current) return;
    const right = item.id === round.target.id;
    void pick(item);
    if (right) {
      reelIn(item, at);
      return;
    }
    clearTimers();
    busy.current = true;
    setCommand({ ...layout.biteAt(at), ms: CAST_MS });
    later(CAST_MS + MISS_HOLD_MS, () => setCommand({ ...layout.hook, ms: RETURN_MS }));
    later(CAST_MS + MISS_HOLD_MS + RETURN_MS, () => {
      busy.current = false;
      setCommand(null);
    });
  };

  const ids = QA && round ? qaTargetIds(round.choices.map((c) => c.id === round.target.id)) : [];
  const { bucket, rod, tip, hookSize } = layout;
  const hanging = caught && caught.phase === 'hooked' ? caught : null;
  const hangSize = Math.round(layout.fishSize * HANG);

  return (
    <View style={styles.root} testID="fishing" onLayout={stage.onLayout}>
      {stage.ready && <SceneImage source={LAKE} testID="fishing-lake" anchor={LAKE_ANCHOR} />}
      {stage.ready && (
        <>
          {/* Cần câu nằm trước xô để bé thấy cả tay cầm và máy câu. */}
          <View pointerEvents="none" style={[styles.rod, { left: rod.left, top: rod.top, width: rod.size, height: rod.size }]}>
            <Image source={ROD} testID="fishing-rod" style={{ width: rod.size, height: rod.size }} fadeDuration={0} />
          </View>
          <Animated.View pointerEvents="none" testID="fishing-line" style={[styles.line, { left: tip.x, top: tip.y }, line.style]} />
        </>
      )}
      {stage.ready &&
        round?.choices.map((item, i) => {
          const spot = layout.fish[i];
          const gone = caught?.item.id === item.id && caught.phase !== 'cast';
          const held = caught?.item.id === item.id;
          return (
            <React.Fragment key={`${idx}-${item.id}`}>
              <Zone at={spot} width={layout.fishSize} height={layout.fishSize} qaId={QA && !picked ? (item.id === round.target.id ? 'target-zone-correct' : `target-zone-${ids[i]?.replace('target-', '')}`) : undefined} />
              {!gone && (
                <Actor
                  x={spot.x}
                  y={spot.y}
                  width={layout.fishSize}
                  height={layout.fishSize}
                  // Con đang được quăng dây tới thì đứng yên để lưỡi câu chạm đúng miệng.
                  motion={held ? undefined : { kind: 'swim', range: SWIM.range, ampY: SWIM.ampY, periodMs: SWIM.periodMs + i * 600, phase: i * 2.1 }}
                  isTarget={item.id === round.target.id}
                  viewRef={refFor(item.id)}
                  body={<Image source={FISH} style={{ width: layout.fishSize * 1.42, height: layout.fishSize * 1.18 }} resizeMode="contain" />}
                >
                  <Wiggle trigger={missed?.id === item.id ? missed.n : 0}>
                    <BigTouchable testID={`fish-${item.id}`} onPress={() => tap(item, spot)} style={[styles.hit, { width: layout.fishSize, height: layout.fishSize }]}>
                      <FishArt item={item} size={layout.fishSize} speaking={speakingId === item.id} />
                    </BigTouchable>
                  </Wiggle>
                </Actor>
              )}
            </React.Fragment>
          );
        })}
      {stage.ready && round && (
        <DragActor
          id="hook"
          viewRef={hookRef}
          home={layout.hook}
          width={hookSize}
          height={hookSize}
          zones={layout.fish.slice(0, n)}
          radius={layout.dropRadius}
          lock={lock}
          disabled={() => !!picked || busy.current}
          resetKey={`${idx}-${stage.width}x${stage.height}`}
          command={command}
          onPosition={line.move}
          onStart={() => api.reportInteraction()}
          onDrop={async (z) => {
            const item = round.choices[z];
            // Không chờ lời đọc: chọn sai thì phao thu về ngay.
            const right = item.id === round.target.id;
            void pick(item);
            if (!right) return false;
            reelIn(item, layout.fish[z]);
            return 'hold';
          }}
          qaId={QA && !picked ? 'target-correct' : undefined}
          qaData={QA ? { r: idx } : undefined}
        >
          <Sway>
            <Image source={BOBBER} style={{ width: hookSize, height: hookSize }} resizeMode="contain" fadeDuration={0} />
          </Sway>
          {hanging && (
            <RNAnimated.View
              testID="fishing-catch"
              style={[
                styles.hang,
                { top: hookSize * 0.7, width: hangSize, height: hangSize, left: (hookSize - hangSize) / 2 },
                {
                  opacity: drop.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
                  transform: [
                    { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, layout.dropDistance] }) },
                    { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }) },
                  ],
                },
              ]}
            >
              <FishArt item={hanging.item} size={hangSize} speaking={speakingId === hanging.item.id} hanging />
            </RNAnimated.View>
          )}
        </DragActor>
      )}
      {stage.ready && (
        <View pointerEvents="none" testID={`fishing-bucket-${inBucket}`} style={[styles.bucket, { left: bucket.x - bucket.size / 2, top: bucket.y - bucket.size / 2, width: bucket.size, height: bucket.size }]}>
          <Image source={BUCKET} style={{ width: bucket.size, height: bucket.size }} resizeMode="contain" fadeDuration={0} />
          {/* Đuôi những con đã câu nhô khỏi mặt nước trong xô: bé thấy mình câu được mấy con. */}
          <View style={[styles.tails, { height: bucket.size * WATER_Y }]}>
            {Array.from({ length: Math.min(inBucket, TAIL_SPOTS.length) }, (_, i) => (
              <Image
                key={i}
                testID={`bucket-fish-${i + 1}`}
                source={FISH}
                style={{ position: 'absolute', width: bucket.size * 0.44, height: bucket.size * 0.38, left: bucket.size * TAIL_SPOTS[i].x, top: bucket.size * TAIL_SPOTS[i].y, transform: [{ rotate: `${TAIL_SPOTS[i].rot}deg` }] }}
                resizeMode="contain"
              />
            ))}
          </View>
        </View>
      )}
      {splash && <Burst key={`${idx}-${splash.n}`} x={splash.x} y={splash.y} />}
    </View>
  );
}

export const fishingGame: GameDefinition<FishingParams> = defineLegacyGame({
  type: 'fishing',
  paramsSchema,
  slots: ['G2'],
  estimatedSeconds: 80,
  itemRules: { min: 2, max: 6, kinds: ['word', 'letter', 'number', 'phrase'] },
  Component: Fishing,
});
registerGame(fishingGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  rod: { position: 'absolute', zIndex: 7 },
  line: { position: 'absolute', height: 2.5, marginTop: -1.25, backgroundColor: '#5B4636', transformOrigin: '0% 50%' },
  sway: { transformOrigin: '50% 7%' },
  hit: { padding: 0, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  art: { alignItems: 'center', justifyContent: 'center' },
  hangBody: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  hang: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  bucket: { position: 'absolute', alignItems: 'center', justifyContent: 'center', zIndex: 6 },
  tails: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  sign: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.94)', borderWidth: 4, borderColor: '#FFD166' },
});
