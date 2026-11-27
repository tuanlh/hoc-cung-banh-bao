import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { content } from '../../core/content';
import { isTopicCompleted, useProgress } from '../../core/progress';
import { QA, qaEvent, qaRuntime } from '../../core/qa';
import { useSessionState } from '../../core/session-timer';
import { getGame } from '../../games/engine/registry';
import { GameHost } from '../../games/engine';
import { LegacyGameRoute } from './LegacyGameRoute';
import { LessonStars, TransitionScreen } from './TransitionScreen';
import { setLessonResult } from './lessonResult';

export interface LessonPlayerProps {
  lessonId: string;
  /** Xong cả 3 game: sang Celebration. */
  onDone(): void;
  onExit(): void;
  onBack?(): void;
  /** Chỉ QA. */
  startRound?: number;
}

type Phase = { kind: 'playing'; index: number } | { kind: 'transition'; index: number };

/**
 * Bài = 3 game nối tiếp G1 → G2 → G3 + 2 màn chuyển (FR-030). Mỗi game xong lưu ngay 1 sao (`completeGame`);
 * vào lại chạy tiếp từ game đầu chưa xong; bài đã đủ 3 sao thì `resetRun` rồi chơi lại từ G1 (không giảm bestStars).
 * Bài chưa chuẩn hoá (1 game) chạy luồng cũ.
 */
export function LessonPlayer(props: LessonPlayerProps) {
  const lesson = useMemo(() => content.lesson(props.lessonId), [props.lessonId]);
  if ((lesson.games?.length ?? 0) !== 3) {
    return <LegacyGameRoute lessonId={props.lessonId} onDone={props.onDone} onExit={props.onExit} onBack={props.onBack} startRound={props.startRound} />;
  }
  return <ThreeGamePlayer {...props} />;
}

function ThreeGamePlayer({ lessonId, onDone, onExit, onBack, startRound }: LessonPlayerProps) {
  const lesson = useMemo(() => content.lesson(lessonId), [lessonId]);
  const sessionState = useSessionState();
  const [phase, setPhase] = useState<Phase>(() => {
    const st = useProgress.getState();
    const rec = st.lessons[lessonId];
    if (rec?.gamesDone.every(Boolean)) st.resetRun(lessonId);
    // Chỉ QA: nhảy thẳng tới game có gameType yêu cầu (không đổi tiến độ).
    const qaIdx = QA && qaRuntime.game ? lesson.games.findIndex((g) => g.gameType === qaRuntime.game) : -1;
    return { kind: 'playing', index: qaIdx >= 0 ? (qaIdx as 0 | 1 | 2) : useProgress.getState().nextGameIndex(lessonId) };
  });

  const handleGameDone = useCallback(
    (index: 0 | 1 | 2) => {
      const step = lesson.games[index];
      const est = getGame(step.gameType).estimatedSeconds;
      // Lưu đồng bộ TRƯỚC khi chuyển cảnh/vào Rest (SC-014).
      const r = useProgress.getState().completeGame(lessonId, index, { estimatedSeconds: est });
      qaEvent('game_end', { index, gameType: step.gameType, stars: r.stars });
      if (index === 2) {
        const topic = content.topics().find((t) => t.id === lesson.topicId);
        const topicCompleted = !!topic && r.lessonDone && isTopicCompleted(topic, useProgress.getState().lessons);
        setLessonResult({ lessonId, stars: r.stars, newSticker: r.newSticker, topicCompleted });
        onDone();
        return;
      }
      // Hết giờ/khoá: đã lưu, bỏ màn chuyển (Rest do App vẽ đè).
      if (sessionState === 'locked') return;
      setPhase({ kind: 'transition', index });
    },
    [lesson, lessonId, onDone, sessionState],
  );

  if (phase.kind === 'transition') {
    const next = phase.index + 1;
    return (
      <TransitionScreen
        completed={phase.index + 1}
        onDone={() => setPhase({ kind: 'playing', index: next })}
        timeScale={QA ? qaRuntime.time : 1}
      />
    );
  }

  const index = phase.index as 0 | 1 | 2;
  const done = useProgress.getState().lessons[lessonId]?.bestStars ?? 0;
  return (
    <View style={{ flex: 1 }}>
      <GameHost
        key={index}
        lesson={lesson}
        step={lesson.games[index]}
        onComplete={() => handleGameDone(index)}
        onExit={onExit}
        onBack={onBack}
        startRound={index === 0 ? startRound : undefined}
      />
      <View pointerEvents="none" style={{ position: 'absolute', top: 4, left: 0, right: 0, alignItems: 'center' }}>
        <LessonStars completed={Math.max(done, index)} size={20} />
      </View>
    </View>
  );
}
