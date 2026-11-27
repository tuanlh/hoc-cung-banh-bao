import { QA, QaTarget } from '../../core/qa';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import { BigTouchable, ContentLabel, fitRowBelowNav, GAME_ROW_GAP, LABEL_MIN_SP, NAV_CLEAR_TOP, letterFontSize, theme, useScreenMetrics } from '../../core/ui-kit';
import type { ViewHandle } from '../../core/guidance';
import { perfMark } from '../../core/perf';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite, playableItems } from '../engine/ItemSprite';

export const paramsSchema = z.object({
  layout: z.enum(['scene', 'grid']).default('scene'),
  perScene: z.number().int().min(1).max(4).default(4),
});
export type TapToHearParams = z.infer<typeof paramsSchema>;

/** Chia mục thành các cảnh, mỗi cảnh <= perScene vật chạm được. */
export function splitScenes<T>(items: T[], perScene: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += perScene) out.push(items.slice(i, i + perScene));
  return out;
}

export function TapToHear({ lesson, params, api }: GameProps<TapToHearParams>) {
  const scenes = useMemo(
    () => splitScenes(playableItems(lesson.items), Math.min(params.perScene, 4)),
    [lesson.items, params.perScene],
  );
  const [sceneIdx, setSceneIdx] = useState(0);
  const [tapped, setTapped] = useState<Set<string>>(new Set());
  const busyRef = useRef(false);
  // Cơ chế tuần tự: chỉ vật đầu mở sẵn; đọc xong vật thứ k thì mở vật k+1. Đang đọc thì khoá hết.
  const [unlocked, setUnlocked] = useState(1);
  const [speaking, setSpeaking] = useState(false);
  const alive = useRef(true);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakingId = useSpeakingItem();
  const refs = useRef<Record<string, React.RefObject<ViewHandle | null>>>({});
  const refFor = (id: string) => (refs.current[id] ??= React.createRef<ViewHandle>());

  const scene = scenes[sceneIdx] ?? [];
  const metrics = useScreenMetrics();
  const bigLabel = scene.some((it) => it.kind === 'letter' || it.kind === 'number');
  const { textStyle: labelTextStyle, labelH } = tapToHearLabelMetrics(bigLabel);
  // Chữ cái/số đơn (≥ 160sp) quá lớn để đặt dưới từng hình: một "sân khấu" chữ chung dưới hàng hình, hiện chữ của hình vừa chạm.
  const spriteSize = bigLabel
    ? bigStageSpriteSize(metrics, scene.length, labelH)
    : fitRowBelowNav(metrics, scene.length, theme.touch.object, labelH + 8);
  const [lastTapped, setLastTapped] = useState<string | null>(null);
  const stageItem = bigLabel ? scene.find((it) => it.id === lastTapped) : undefined;
  const firstUntapped = scene.find((it) => !tapped.has(it.id));

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    };
  }, []);

  useEffect(() => {
    perfMark('tapped-committed', String(tapped.size));
  }, [tapped]);

  useEffect(() => {
    if (scenes.length === 0) api.complete(); // không có vật nào chơi được
  }, [scenes.length, api]);

  useEffect(() => {
    api.setHintTarget(firstUntapped ? refFor(firstUntapped.id) : null, undefined, undefined, firstUntapped ? { itemId: firstUntapped.id } : undefined);
  }, [sceneIdx, firstUntapped?.id]);

  const onTap = (item: LearningItem, idx: number) => {
    if (busyRef.current) return; // đang đọc: bỏ qua chạm (không xếp hàng)
    perfMark('tap-handler', item.id);
    api.reportInteraction();
    setLastTapped(item.id);
    busyRef.current = true;
    setSpeaking(true);
    const next = tapped.has(item.id) ? tapped : new Set(tapped).add(item.id);
    const sceneCompleted = !tapped.has(item.id) && scene.every((it) => next.has(it.id));
    if (!tapped.has(item.id)) setTapped(next);
    // chạm lại vật đã chạm vẫn đọc lại từ; chỉ qua cảnh/hoàn thành sau khi đọc xong để không cắt tiếng chữ cái
    let timer: ReturnType<typeof setTimeout> | undefined;
    const safety = new Promise<void>((r) => { timer = setTimeout(r, BUSY_MAX_MS); });
    Promise.race([Promise.resolve(api.sayItem(item, { withPhrase: true })).catch(() => undefined), safety]).finally(() => {
      if (timer) clearTimeout(timer);
      if (!alive.current) return;
      busyRef.current = false;
      setSpeaking(false);
      setUnlocked((u) => Math.max(u, idx + 2));
      if (sceneCompleted) {
        if (advanceTimer.current) clearTimeout(advanceTimer.current);
        advanceTimer.current = setTimeout(() => {
          if (!alive.current) return;
          api.turnFinished();
          const last = sceneIdx >= scenes.length - 1;
          if (last || api.shouldWrapUp) api.complete();
          else {
            setUnlocked(1);
            setSceneIdx(sceneIdx + 1);
          }
        }, 350);
      }
    });
  };

  return (
    <View style={bigLabel ? styles.column : styles.fill} testID="tap-to-hear">
    <View style={bigLabel ? styles.stageRow : styles.row}>
      {scene.map((item, idx) => (
        <View key={item.id} style={[styles.cell, idx >= unlocked && styles.locked]}>
          <View ref={refFor(item.id)} collapsable={false}>
            <BigTouchable testID={`item-${item.id}`} disabled={idx >= unlocked || speaking} onPress={() => onTap(item, idx)} style={styles.touch}>
              <ItemSprite item={item} size={spriteSize} bare={idx >= unlocked} />
              <QaTarget id={QA && idx === scene.findIndex((s, k) => k < unlocked && !tapped.has(s.id)) ? 'target-correct' : undefined} />
            </BigTouchable>
          </View>
          {!bigLabel && (
            <View style={[styles.label, { height: labelH }]}>
              {tapped.has(item.id) && <ContentLabel item={item} highlight={speakingId === item.id} style={labelTextStyle} />}
            </View>
          )}
        </View>
      ))}
    </View>
    {bigLabel && (
      <View style={[styles.label, { height: labelH }]} testID="tap-stage">
        {stageItem && <ContentLabel key={stageItem.id} item={stageItem} highlight={speakingId === stageItem.id} style={labelTextStyle} />}
      </View>
    )}
    </View>
  );
}

export const tapToHearGame: GameDefinition<TapToHearParams> = defineLegacyGame({
  type: 'tap-to-hear',
  paramsSchema,
  slots: ['G1'],
  estimatedSeconds: 90,
  itemRules: { min: 3, max: 6, kinds: ['word', 'letter', 'number'] },
  Component: TapToHear,
});

registerGame(tapToHearGame);

/**
 * Nhãn chữ: lineHeight = fontSize × tỉ lệ (Baloo2 có line box tự nhiên ~1,6em, ascent lớn nên chữ lệch xuống và pill phình
 * cao hơn ô nhãn → bị cắt đáy). Tỉ lệ nhỏ hơn kéo chữ lên giữa pill; DỄ CHỈNH khi kiểm chứng trên A22.
 * Cap-height Baloo2 ≈ 0,7em, descent giữ nguyên ≈ 0,52em ⇒ lineHeight ≥ ~1,25em để đỉnh chữ không lẹm lên trên.
 */
export const TTH_LABEL_LINE_RATIO = 1.3; // từ (48sp)
export const TTH_BIG_LINE_RATIO = 1.25; // chữ/số đơn (160sp)
/** Viền pill của ContentLabel mặc định (borderWidth 3 × 2) — phải khớp ContentLabel. */
export const TTH_PILL_BORDER = 6;
/** Dư an toàn của ô nhãn so với pill để không bao giờ cắt. */
export const TTH_LABEL_SLACK = 8;

/** Style chữ + chiều cao ô nhãn (labelH ≥ pillH + dư). pillH = lineHeight + 2×viền. */
export function tapToHearLabelMetrics(big: boolean) {
  const fontSize = big ? letterFontSize() : Math.max(LABEL_MIN_SP, theme.fontSize.content);
  const lineHeight = Math.round(fontSize * (big ? TTH_BIG_LINE_RATIO : TTH_LABEL_LINE_RATIO));
  const pillH = lineHeight + TTH_PILL_BORDER;
  return {
    fontSize,
    lineHeight,
    pillH,
    labelH: pillH + TTH_LABEL_SLACK,
    textStyle: { lineHeight, includeFontPadding: false, textAlignVertical: 'center' } as const,
  };
}

/** Cỡ hình khi có sân khấu chữ lớn: vừa chiều cao còn lại dưới nhãn, không nhỏ hơn vùng chạm tối thiểu. */
export function bigStageSpriteSize(metrics: { contentWidth: number; contentHeight: number }, n: number, labelH: number): number {
  const byWidth = Math.floor((metrics.contentWidth - Math.max(0, n - 1) * GAME_ROW_GAP) / Math.max(1, n));
  const byHeight = Math.floor(metrics.contentHeight - labelH - STAGE_TOP);
  return Math.max(theme.touch.min, Math.min(theme.touch.object, byWidth, byHeight));
}
/** Hàng hình nằm giữa màn (không tới cụm nút góc trái) nên chỉ cần chừa mép trên nhỏ. */
export const STAGE_TOP = 4;

/** Mốc an toàn mở khoá chạm nếu audio lỗi/không resolve. */
export const BUSY_MAX_MS = 8000;
const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: GAME_ROW_GAP, paddingTop: NAV_CLEAR_TOP },
  column: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: STAGE_TOP },
  stageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: GAME_ROW_GAP },
  cell: { alignItems: 'center', gap: 8 },
  locked: { opacity: 0.35 },
  touch: { padding: 0 },
  label: { justifyContent: 'center' },
});
