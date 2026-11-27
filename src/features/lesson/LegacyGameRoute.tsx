import React, { useMemo } from 'react';
import { content } from '../../core/content';
import { GameHost } from '../../games/engine';

export interface LegacyGameRouteProps {
  lessonId: string;
  /** Sau khi game xong: chuyển thẳng sang Celebration. */
  onDone(): void;
  onExit(): void;
  onBack?(): void;
  /** Chỉ QA. */
  startRound?: number;
}

/**
 * Luồng cũ (1 bài = 1 game): GameHost báo `onComplete`, route chuyển thẳng sang Celebration.
 */
export function LegacyGameRoute({ lessonId, onDone, onExit, onBack, startRound }: LegacyGameRouteProps) {
  // Giữ nguyên object lesson giữa các lần render: GameHost chạy lại preload khi `lesson` đổi tham chiếu.
  const lesson = useMemo(() => content.lesson(lessonId), [lessonId]);
  return <GameHost lesson={lesson} onComplete={onDone} onExit={onExit} onBack={onBack} startRound={startRound} />;
}
