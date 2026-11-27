import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import type { LearningItem } from '../../core/content/schema';
import { QA } from '../../core/qa';
import { random } from '../../core/random';
import { theme } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, useSpeakingItem, type GameDefinition, type GameProps } from '../engine';
import { ItemSprite, playableItems } from '../engine/ItemSprite';
import { Backdrop, Burst, DragActor, Face, listenRounds, spread, useAlive, useRefMap, useStage, Wiggle, Zone } from '../engine/scene';
import { clampStartRound } from '../engine/types';

export const paramsSchema = z.object({
  choices: z.union([z.literal(2), z.literal(3)]).default(3),
  rounds: z.number().int().min(1).max(4).default(3),
});
export type PhonicsParams = z.infer<typeof paramsSchema>;

export const PROMPT_REF = 'vi/prompt-phonics-pair';

/**
 * "A là Apple": một chữ cái lớn và 2–3 hình; bé kéo hình bắt đầu bằng âm của chữ đó vào ô chữ.
 * Hình của mỗi chữ là ảnh minh hoạ của chính mục chữ cái (A → quả táo), đọc kiểu giáo viên "A … as in apple … A".
 */
export function PhonicsPair({ lesson, params, api, startRound }: GameProps<PhonicsParams>) {
  const items = useMemo(() => playableItems(lesson.items), [lesson.items]);
  const rounds = useMemo(() => listenRounds(items, params.rounds, params.choices, random), [items, params.rounds, params.choices]);
  const [idx, setIdx] = useState(() => clampStartRound(startRound, params.rounds));
  const [matched, setMatched] = useState<string | null>(null);
  const [miss, setMiss] = useState(0);
  const done = useRef(false);
  const lock = useRef<string | null>(null);
  const alive = useAlive();
  const refFor = useRefMap();
  const speakingId = useSpeakingItem();
  const stage = useStage();
  const round = rounds[idx];

  useEffect(() => {
    if (!round) {
      api.complete();
      return;
    }
    done.current = false;
    setMatched(null);
    // Gợi ý chỉ vào đúng hình cần kéo.
    api.setHintTarget(refFor(round.target.id), undefined, undefined, { itemId: round.target.id });
    void api.sayPromptWithItem(PROMPT_REF, round.target);
    // eslint-disable-next-line
  }, [idx]);

  const n = round?.choices.length ?? 1;
  const pic = Math.max(theme.touch.min, Math.min(130, Math.floor(stage.width / n - theme.touch.gap), Math.floor(stage.height * 0.38)));
  const box = Math.max(pic, Math.min(190, Math.floor(stage.height - pic - 24)));
  const slot = { x: stage.width * 0.52, y: box / 2 + 4 };
  const homes = spread(n, 0, stage.width, stage.height - pic / 2 - 4);

  const choose = async (item: LearningItem): Promise<boolean> => {
    if (done.current || !round) return false;
    const ok = item.id === round.target.id;
    if (!ok) {
      setMiss((m) => m + 1);
      await api.reportAnswer(false, item);
      return false;
    }
    done.current = true;
    setMatched(item.id);
    void (async () => {
      await api.reportAnswer(true, item);
      if (!alive.current) return;
      await api.sayItem(item, { withPhrase: true });
      if (!alive.current) return;
      api.turnFinished();
      if (idx + 1 >= rounds.length || api.shouldWrapUp) api.complete();
      else setIdx(idx + 1);
    })();
    return true;
  };

  return (
    <View style={styles.root} testID="phonics-pair" onLayout={stage.onLayout}>
      {stage.ready && <Backdrop kind="meadow" width={stage.width} height={stage.height} />}
      {stage.ready && round && (
        <>
          <Zone at={slot} width={box * 1.7} height={box} testID="phonics-slot" qaId={QA && !matched ? 'target-zone-correct' : undefined} style={[styles.slot, matched ? styles.slotDone : null]}>
            <Wiggle trigger={miss} style={styles.letter}>
              <Face item={round.target} size={box - 20} card={false} highlight={speakingId === round.target.id} />
            </Wiggle>
          </Zone>
          {round.choices.map((item, i) => (
            <DragActor
              key={`${idx}-${item.id}`}
              id={item.id}
              viewRef={refFor(item.id)}
              home={homes[i]}
              width={pic}
              height={pic}
              zones={[slot]}
              radius={Math.max(110, box * 0.75)}
              lock={lock}
              disabled={() => done.current}
              onStart={() => api.reportInteraction()}
              onTap={() => void api.sayItem(item)}
              onDrop={() => choose(item)}
              qaId={QA && !matched && item.id === round.target.id ? 'target-correct' : undefined}
              qaData={QA ? { r: idx } : undefined}
              testID={`phonic-${item.id}`}
            >
              {matched === item.id ? null : <ItemSprite item={item} size={pic} />}
            </DragActor>
          ))}
          {matched && (
            <View pointerEvents="none" style={[styles.landed, { left: slot.x + box * 0.85 + 6, top: slot.y - pic / 2 }]}>
              <ItemSprite item={round.target} size={pic} />
            </View>
          )}
          {matched && <Burst x={slot.x} y={slot.y} />}
        </>
      )}
    </View>
  );
}

export const phonicsPairGame: GameDefinition<PhonicsParams> = defineLegacyGame({
  type: 'phonics-pair',
  paramsSchema,
  slots: ['G2', 'G3'],
  estimatedSeconds: 75,
  itemRules: { min: 2, max: 6, kinds: ['letter'] },
  Component: PhonicsPair,
});
registerGame(phonicsPairGame);

const styles = StyleSheet.create({
  root: { flex: 1 },
  slot: { borderWidth: 5, borderStyle: 'dashed', borderColor: theme.colors.primary, borderRadius: theme.radius, backgroundColor: 'rgba(255,255,255,0.9)' },
  slotDone: { borderStyle: 'solid', borderColor: theme.colors.accent },
  letter: { alignItems: 'center', justifyContent: 'center' },
  landed: { position: 'absolute' },
});
