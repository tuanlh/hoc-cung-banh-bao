import { QaTarget } from '../../core/qa';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { content } from '../../core/content';
import type { ViewHandle } from '../../core/guidance';
import { BigTouchable, ContentLabel, fitRowBelowNav, GAME_ROW_GAP, NAV_CLEAR_TOP, theme, useScreenMetrics } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite } from '../engine/ItemSprite';

export const paramsSchema = z.object({
  object: z.string(),
  from: z.number().int().min(1).default(1),
  to: z.number().int().min(1).max(10),
});
const SLOT_BORDER = 6;
/** Khoảng cách dọc giữa 2 hàng ô: viền trong suốt của mỗi ô đã góp 2*SLOT_BORDER vào khoảng cách chạm (>= touch.gap). */
const ROW_GAP_V = theme.touch.gap - SLOT_BORDER * 2;
export type CountParams = z.infer<typeof paramsSchema>;

/** Mục số theo thứ tự giá trị (từ `from` đến `to`). */
export function numberItems<T extends { value?: number }>(items: T[], from: number, to: number): T[] {
  return items.filter((i) => (i.value ?? 0) >= from && (i.value ?? 0) <= to).sort((a, b) => (a.value ?? 0) - (b.value ?? 0));
}

export function Count({ lesson, params, api }: GameProps<CountParams>) {
  const numbers = useMemo(() => numberItems(lesson.items, params.from, params.to), [lesson.items, params.from, params.to]);
  const objectItem = useMemo(() => content.item(params.object), [params.object]);
  const [counted, setCounted] = useState(0);
  const [recap, setRecap] = useState(false);
  const busy = useRef(false);
  const alive = useRef(true);
  const speakingId = useSpeakingItem();
  const refs = useRef<React.RefObject<ViewHandle | null>[]>([]);
  const refAt = (i: number) => (refs.current[i] ??= React.createRef<ViewHandle>());
  const total = numbers.length;
  const metrics = useScreenMetrics();
  // Tối đa 5 vật/hàng, tối đa 2 hàng; số đếm hiện đè lên vật (không chiếm thêm chiều cao).
  const rows = total > 5 ? 2 : 1;
  const perRow = Math.ceil(total / rows);
  // Mỗi ô có viền 2 bên (SLOT_BORDER*2): trừ ra để cả hàng vừa chiều rộng và không bị xuống dòng/tràn chiều cao.
  const frame = SLOT_BORDER * 2;
  const byHeight = Math.floor((metrics.contentHeight - NAV_CLEAR_TOP - (rows - 1) * ROW_GAP_V) / rows) - frame;
  const objSize = Math.max(theme.touch.min, Math.min(fitRowBelowNav(metrics, perRow, 160) - frame, byHeight));

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (total === 0) return api.complete();
    if (counted < total) api.setHintTarget(refAt(counted), undefined, undefined, { itemId: numbers[counted].id });
    // eslint-disable-next-line
  }, [counted, total]);

  const onTap = async (i: number) => {
    if (i !== counted || recap || busy.current) return; // chỉ vật kế tiếp chạm được, không chồng giọng
    busy.current = true;
    api.reportInteraction();
    try {
      await api.sayItem(numbers[i]);
    } finally {
      busy.current = false;
    }
    if (!alive.current) return;
    const next = counted + 1;
    setCounted(next);
    if (next >= total) {
      setRecap(true);
      for (const n of numbers) {
        if (!alive.current) return;
        await api.say(n.audioEn); // đọc lại cả dãy
      }
      if (!alive.current) return;
      await api.reportAnswer(true);
      if (!alive.current) return;
      api.turnFinished();
      api.complete();
    }
  };

  return (
    <View style={styles.root} testID="count">
      <View style={[styles.row, { maxWidth: perRow * (objSize + frame) + (perRow - 1) * GAME_ROW_GAP + 1 }]}>
        {numbers.map((n, i) => {
          const active = i === counted && !recap;
          const done = i < counted;
          return (
            <View key={n.id} ref={refAt(i)} collapsable={false} style={[styles.slot, { opacity: i <= counted ? 1 : 0.35 }, active && styles.active, done && styles.done]}>
              <BigTouchable testID={`obj-${i}`} disabled={!active} onPress={() => onTap(i)} style={{ padding: 0 }}>
                <ItemSprite item={objectItem} size={objSize} bare={i > counted} />
                <QaTarget id={active ? 'target-correct' : undefined} />
              </BigTouchable>
              {done && (
                <View pointerEvents="none" style={styles.badge}>
                  <ContentLabel
                    item={n}
                    highlight={speakingId === n.id}
                    style={{ fontSize: Math.max(theme.fontSize.content, Math.round(objSize * 0.45)), lineHeight: Math.max(theme.fontSize.content + 4, Math.round(objSize * 0.5)) }}
                  />
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export const countGame: GameDefinition<CountParams> = defineLegacyGame({
  type: 'count',
  paramsSchema,
  slots: ['G3'],
  estimatedSeconds: 75,
  itemRules: { min: 1, max: 10, kinds: ['number'] },
  Component: Count,
});
registerGame(countGame);

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: NAV_CLEAR_TOP },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: GAME_ROW_GAP, rowGap: ROW_GAP_V },
  slot: { alignItems: 'center', borderRadius: theme.radius + 8, borderWidth: SLOT_BORDER, borderColor: 'transparent' },
  /** Vật kế tiếp cần chạm: viền cam sáng (khớp lời "chạm vào hình sáng lên"). */
  active: { borderColor: theme.colors.primary },
  done: { borderColor: theme.colors.accent },
  badge: { position: 'absolute', bottom: 4, paddingHorizontal: 12, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.85)' },
});
