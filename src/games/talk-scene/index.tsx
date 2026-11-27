import { QaTarget } from '../../core/qa';
import React, { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { assets } from '../../core/content';
import type { ViewHandle } from '../../core/guidance';
import { BigTouchable, ContentLabel, SpeakerIcon, theme, useScreenMetrics } from '../../core/ui-kit';
import { defineLegacyGame, registerGame, type GameDefinition, type GameProps } from '../engine';

export const turnSchema = z.object({ item: z.string(), reply: z.string().regex(/^en\/[a-z0-9-]+$/).optional() });
export const paramsSchema = z.object({
  characters: z.array(z.string()).max(2).default([]),
  turns: z.array(turnSchema).default([]),
});
export type TalkParams = z.infer<typeof paramsSchema>;

/** Chỗ dành cho câu nói dưới tranh: nhãn 48sp (~70dp) + khoảng cách 48dp (chừa chỗ cho mũi tên gợi ý tutorial chỉ vào tranh). Câu nằm dưới tranh nên không bị tranh che/tràn. */
const PHRASE_RESERVE = 84 + 48;
/** Chừa đỉnh để vòng gợi ý (nở 12dp quanh tranh) không đè dải sao HUD. */
export const TALK_TOP_CLEAR = 20;

type Phase ='character' | 'child' | 'reply';

/** Cỡ ô loa bên trái tranh (chỉ hiển thị, không chạm). */
export const SPEAKER_SIZE = 96;

/**
 * App đọc câu (loa sáng lên), hình minh hoạ của câu đó nằm ở tiền cảnh; bé chạm vào hình để "nói lại", app đọc câu
 * đáp (nếu có), rồi sang lượt kế. Hình luôn khớp với câu đang đọc (cùng một mục của lượt).
 */
export function TalkScene({ lesson, params, api }: GameProps<TalkParams>) {
  const turns = params.turns.length > 0 ? params.turns : lesson.items.map((i) => ({ item: i.id, reply: undefined }));
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('character');
  const alive = useRef(true);
  const bubbleRef = useRef<ViewHandle>(null);
  const turn = turns[idx];
  const item = turn ? lesson.items.find((i) => i.id === turn.item) : undefined;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!turn || !item) return api.complete();
    let active = true;
    setPhase('character');
    (async () => {
      await api.say(item.audioEn); // đọc câu mẫu
      if (!active || !alive.current) return;
      setPhase('child');
      api.setHintTarget(bubbleRef, undefined, undefined, { itemId: item.id });
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line
  }, [idx]);

  const onChildTap = async () => {
    if (phase !== 'child' || !item) return;
    api.reportInteraction();
    setPhase('reply');
    await api.reportAnswer(true, item); // luôn đúng: không có sai
    if (!alive.current) return;
    if (turn.reply) await api.say(turn.reply); // câu đáp
    if (!alive.current) return;
    api.turnFinished();
    if (idx + 1 >= turns.length || api.shouldWrapUp) api.complete();
    else setIdx(idx + 1);
  };

  const metrics = useScreenMetrics();
  // Tranh của lượt hiện tại: nằm ở tiền cảnh, to, là vật bé chạm (không phải ảnh nền mờ).
  const pictureSize = Math.max(
    theme.touch.object,
    Math.min(metrics.contentHeight - TALK_TOP_CLEAR - PHRASE_RESERVE,Math.floor(metrics.contentWidth - (SPEAKER_SIZE + theme.touch.gap) * 2)),
  );
  const picture = item ? assets.image(item.image) : undefined;
  return (
    <View style={styles.root} testID="talk-scene">
      <View style={[styles.speaker, phase === 'child' ? styles.speakerIdle : styles.speakerOn]} pointerEvents="none" testID={`talk-speaker-${phase}`}>
        <SpeakerIcon />
      </View>
      <View style={styles.stage}>
        <View ref={bubbleRef} collapsable={false}>
          <BigTouchable
            key={idx}
            testID="talk-picture"
            disabled={phase !== 'child'}
            onPress={onChildTap}
            style={[styles.picture, phase === 'reply' && styles.pictureReply, { width: pictureSize, height: pictureSize }]}
          >
            {picture !== undefined && (
              <Image source={picture} style={{ width: pictureSize - 16, height: pictureSize - 16 }} resizeMode="contain" testID="talk-image" />
            )}
            <QaTarget id="target-correct" />
          </BigTouchable>
        </View>
        {item && (
          <View style={styles.phrase} pointerEvents="none">
            <ContentLabel item={item} field="phrase" highlight={phase === 'character' || phase === 'reply'} />
          </View>
        )}
      </View>
      <View style={styles.balance} pointerEvents="none" />
    </View>
  );
}

export const talkSceneGame: GameDefinition<TalkParams> = defineLegacyGame({
  type: 'talk-scene',
  paramsSchema,
  slots: ['G1'],
  estimatedSeconds: 60,
  itemRules: { min: 1, max: 4, kinds: ['phrase'] },
  Component: TalkScene,
});
registerGame(talkSceneGame);

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.touch.gap, paddingTop: TALK_TOP_CLEAR },
  speaker: {
    width: SPEAKER_SIZE, height: SPEAKER_SIZE, borderRadius: SPEAKER_SIZE / 2, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.colors.white, borderWidth: 6,
  },
  speakerOn: { borderColor: theme.colors.primary },
  speakerIdle: { borderColor: theme.colors.white, opacity: 0.45 },
  /** Đệm bên phải bằng ô loa để tranh nằm giữa màn. */
  balance: { width: SPEAKER_SIZE },
  stage: { alignItems: 'center', gap: 48 },
  phrase: { alignItems: 'center' },
  picture: {
    padding: 0, backgroundColor: theme.colors.white, borderWidth: 4, borderColor: theme.colors.white, elevation: 6,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
  },
  pictureReply: { borderColor: theme.colors.accent },
});
