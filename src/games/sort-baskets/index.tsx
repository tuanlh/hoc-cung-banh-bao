import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { assets } from '../../core/content';
import type { LearningItem } from '../../core/content/schema';
import { QA } from '../../core/qa';
import { random } from '../../core/random';
import { ContentLabel, NAV_CLEAR_TOP, theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite, playableItems } from '../engine/ItemSprite';
import { Backdrop, Burst, DragActor, shuffled, useAlive, useRefMap, useStage, wait, Wiggle, Zone } from '../engine/scene';

export const paramsSchema = z.object({
  /** Đúng 2 giỏ: ảnh đại diện nhóm và danh sách mục thuộc nhóm đó. */
  baskets: z.array(z.object({ icon: z.string(), itemIds: z.array(z.string()).min(1) })).length(2),
});
export type SortParams = z.infer<typeof paramsSchema>;

export const PROMPT_REF = 'vi/prompt-sort-baskets';

export const basketOf = (item: LearningItem, baskets: SortParams['baskets']) => baskets.findIndex((b) => b.itemIds.includes(item.id));

/** Phân loại: mỗi lần một vật hiện ra, được đọc tên; bé kéo vật vào đúng giỏ (nhóm). Thả nhầm thì vật về chỗ cũ. */
export function SortBaskets({ lesson, params, api }: GameProps<SortParams>) {
  const queue = useMemo(
    () => shuffled(playableItems(lesson.items).filter((i) => basketOf(i, params.baskets) >= 0), random),
    [lesson.items, params.baskets],
  );
  const [idx, setIdx] = useState(0);
  const [sorted, setSorted] = useState<LearningItem[]>([]);
  const [miss, setMiss] = useState<{ b: number; n: number }>({ b: -1, n: 0 });
  const done = useRef(false);
  const lock = useRef<string | null>(null);
  const alive = useAlive();
  const refFor = useRefMap();
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const item = queue[idx];
  const right = item ? basketOf(item, params.baskets) : -1;

  useEffect(() => {
    if (!item) {
      if (!queue.length) api.complete();
      return;
    }
    done.current = false;
    api.setHintTarget(refFor(`basket-${right}`), undefined, undefined, { itemId: item.id });
    // Lượt đầu đọc yêu cầu rồi đọc tên vật; các lượt sau chỉ đọc tên.
    void (async () => {
      if (idx === 0) await api.say(PROMPT_REF);
      if (alive.current && !done.current) await api.sayItem(item);
    })();
    // eslint-disable-next-line
  }, [idx, queue.length]);

  const basket = Math.max(theme.touch.min, Math.min(190, Math.floor(stage.height * 0.52), Math.floor(stage.width * 0.28)));
  const piece = Math.max(theme.touch.min, Math.min(140, Math.floor(stage.height - basket - 24)));
  const spots = [
    { x: stage.width * 0.2, y: stage.height - basket / 2 - 4 },
    { x: stage.width * 0.8, y: stage.height - basket / 2 - 4 },
  ];
  const home = { x: stage.width * 0.5, y: Math.max(piece / 2 + 6, NAV_CLEAR_TOP * 0.5) };

  const drop = async (b: number): Promise<boolean> => {
    if (done.current || !item) return false;
    if (b !== right) {
      setMiss((m) => ({ b, n: m.n + 1 }));
      await api.reportAnswer(false, item);
      return false;
    }
    done.current = true;
    const placed = item;
    setSorted((s) => [...s, placed]);
    void (async () => {
      await api.reportAnswer(true, placed);
      if (!alive.current) return;
      await api.sayItem(placed);
      await wait(250);
      if (!alive.current) return;
      api.turnFinished();
      if (idx + 1 >= queue.length || api.shouldWrapUp) api.complete();
      else setIdx(idx + 1);
    })();
    return false;
  };

  const waiting = !!item && !sorted.some((s) => s.id === item.id);
  return (
    <View style={styles.root} testID="sort-baskets" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind="meadow" width={stage.width} height={stage.height} />}
      {stage.ready &&
        params.baskets.map((b, i) => {
          const inside = sorted.filter((s) => basketOf(s, params.baskets) === i);
          const small = Math.min(56, Math.floor(basket / Math.max(2, inside.length)));
          return (
            <Zone
              key={i}
              ref={refFor(`basket-${i}`)}
              at={spots[i]}
              width={basket * 1.25}
              height={basket}
              testID={`sort-basket-${i}`}
              qaId={QA && waiting ? (i === right ? 'target-zone-correct' : 'target-zone-wrong-1') : undefined}
            >
              <Wiggle trigger={miss.b === i ? miss.n : 0}>
                <View style={[styles.basket, { width: basket * 1.25, height: basket }]}>
                  <Image source={assets.image(b.icon)} style={{ width: basket * 0.68, height: basket * 0.68 }} resizeMode="contain" />
                  <View style={styles.inside}>
                    {inside.map((s) => (
                      <ItemSprite key={s.id} item={s} size={small} bare />
                    ))}
                  </View>
                </View>
              </Wiggle>
            </Zone>
          );
        })}
      {stage.ready && item && waiting && (
        <DragActor
          key={item.id}
          id={item.id}
          home={home}
          width={piece}
          height={piece}
          zones={spots}
          radius={Math.max(110, basket * 0.75)}
          lock={lock}
          disabled={() => done.current}
          onStart={() => {
            api.reportInteraction();
            void api.sayItem(item);
          }}
          onTap={() => void api.sayItem(item)}
          onDrop={drop}
          qaId={QA ? 'target-correct' : undefined}
          qaData={QA ? { r: idx } : undefined}
          testID={`sort-item-${item.id}`}
        >
          <ItemSprite item={item} size={piece} />
        </DragActor>
      )}
      {stage.ready && item && speakingId === item.id && (
        <View pointerEvents="none" style={[styles.label, { left: home.x - 110, top: home.y + piece / 2 + 2 }]}>
          <ContentLabel item={item} fitWidth={220} highlight />
        </View>
      )}
      {sorted.length > 0 && <Burst key={sorted.length} x={spots[basketOf(sorted[sorted.length - 1], params.baskets)].x} y={spots[0].y} />}
    </View>
  );
}

export const sortBasketsGame: GameDefinition<SortParams> = defineLegacyGame({
  type: 'sort-baskets',
  paramsSchema,
  slots: ['G3'],
  estimatedSeconds: 80,
  itemRules: { min: 3, max: 6, kinds: ['word'] },
  Component: SortBaskets,
});
registerGame(sortBasketsGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  basket: { alignItems: 'center', justifyContent: 'flex-start', paddingTop: 4, backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: theme.radius + 8, borderWidth: 5, borderColor: '#C98A5A' },
  inside: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  label: { position: 'absolute', width: 220, alignItems: 'center' },
});
