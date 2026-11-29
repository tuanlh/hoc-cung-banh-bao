import { random } from '../../core/random';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { AudioManager } from '../../core/audio';
import { perfMark } from '../../core/perf';
import { assets, type ResolvedGameStep, type ResolvedLesson } from '../../core/content';
import { itemPartRef } from '../../core/content/itemPrompt';
import { itemPromptRefs } from '../../core/content/itemPromptRefs';
import type { LearningItem } from '../../core/content/schema';
import {
  Highlight, PointerArrow, useHintController, useTargetRect, type HintLevel, type HintOptions, type ViewHandle,
} from '../../core/guidance';
import { needsScaffold, useProgress, type ItemMastery } from '../../core/progress';
import { hintsEnabled, QaMarker, qaEvent, scaledMs } from '../../core/qa';
import { getSessionTimer, useSessionState } from '../../core/session-timer';
import {
  FeedbackMark, LabelBudgetProvider, MAX_LABELS_COUNT_GAME, MAX_LABELS_PER_SCREEN, NavCorner, SceneBackground, SunsetIcon, navCornerTop, navCornerWidth, theme, toStagePoint, useScreenMetrics } from '../../core/ui-kit';
import { getGame } from './registry';
import { clearSpeaking, nextSpeakingToken, setSpeaking } from './speakingItem';
import { StreakSparkle } from './StreakSparkle';
import { SceneCalmContext } from './scene/calm';
import { BackdropHostContext, FullScreenBackdrop, type SceneBackdrop } from './scene/fx';
import { VolumeWarning, useSystemMuted } from './VolumeWarning';
import type { GameApi } from './types';

/** Tiếng chuông 'ting' phát mỗi lần bé chọn đúng (thay lời khen giọng nói; quyết định người dùng 2026-11-20). */
export const CORRECT_SFX = 'sfx/ting';
export const GENTLE_WRONG_IDS = ['vi/gentle-wrong-01', 'vi/gentle-wrong-02', 'vi/gentle-wrong-03'];
export const FLASH_MS = 1000;
export const WRONG_LOCK_MS = 250;
/** Khoảng dừng sau khi chọn đúng (đủ để chuông vang và bé thấy dấu ✓) trước khi sang lượt mới. */
export const CORRECT_PAUSE_MS = 700;
/** Trần chờ một lời phản hồi trong reportAnswer, để busy luôn được nhả. */
export const SAY_MAX_MS = 6000;
/** Giảm thời gian chờ gợi ý khi bé đang lúng túng hoặc mục từng nhầm trước đó (vẫn giữ học không lỗi). */
export const ADAPTIVE_PROMPT_MS = 2800;
export const ADAPTIVE_POINT_MS = 4500;

/** Xác định lượt hiện tại có cần gợi ý sớm hơn hay không (do vừa nhầm trong lượt hoặc từ yếu trước đó). */
export function isAdaptiveScaffoldActive(
  itemId: string | undefined,
  roundWrongs: number,
  itemMastery: Record<string, ItemMastery | undefined> | undefined,
): boolean {
  if (roundWrongs > 0) return true;
  if (!itemId || !itemMastery) return false;
  return needsScaffold(itemMastery[itemId]);
}

/** Chờ `p` tối đa `ms`; hết hạn thì trả về luôn (không huỷ `p`). */
export function withTimeout(p: Promise<unknown>, ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    p.then(
      () => {
        clearTimeout(t);
        resolve();
      },
      () => {
        clearTimeout(t);
        resolve();
      },
    );
  });
}

/** Chọn ngẫu nhiên không lặp liền kề. */
export function pickNoRepeat(ids: string[], last: string | undefined, rnd: () => number = random): string {
  const pool = ids.length > 1 ? ids.filter((i) => i !== last) : ids;
  return pool[Math.floor(rnd() * pool.length)];
}

/** Ref thoại gợi ý mặc định theo kiểu trò chơi. */
export const HINT_BY_TYPE: Record<string, string> = {
  'tap-to-hear': 'vi/hint-tap-object',
  'find-it': 'vi/hint-find-it',
  count: 'vi/hint-count',
  'drag-match': 'vi/hint-drag',
  'pop-balloons': 'vi/hint-balloon',
  'talk-scene': 'vi/hint-talk',
  'memory-match': 'vi/hint-memory-match',
  'shadow-match': 'vi/hint-shadow-match',
  'feed-mascot': 'vi/hint-feed-mascot',
  jigsaw: 'vi/hint-jigsaw',
  'trace-letter': 'vi/hint-trace-letter',
  'peekaboo': 'vi/hint-peekaboo',
  'explore-scene': 'vi/hint-explore-scene',
  'fishing': 'vi/hint-fishing',
  'mole-peek': 'vi/hint-mole-peek',
  'catch-gift': 'vi/hint-catch-gift',
  'drive-path': 'vi/hint-drive-path',
  'train-load': 'vi/hint-train-load',
  'connect-dots': 'vi/hint-connect-dots',
  'sort-baskets': 'vi/hint-sort-baskets',
  'phonics-pair': 'vi/hint-phonics-pair',
  'stack-tower': 'vi/hint-stack-tower',
  'rhythm-drum': 'vi/hint-rhythm-drum',
};

/** Game hiện nhiều chữ/số cùng lúc (mỗi vật một nhãn) được nới ngân sách nhãn. */
export const MANY_LABEL_GAMES: string[] = ['count', 'connect-dots', 'stack-tower'];

/**
 * Quãng lặng THÊM (ms) khi đọc chữ cái kiểu giáo viên: "A" [gap1] "as in apple" [gap2] "A".
 * Clip Azure đã có sẵn lặng: sau tên chữ ~1,3 s + đầu "as in" ~0,2 s; sau "as in" ~1,0 s + đầu chữ ~0,2 s.
 * Nên gap1 = 2000 cho quãng nghe thực tế ≈ 3,5 s (yêu cầu: từ 3 s trở lên); gap2 = 0 (đã ~1,2 s).
 */
export const LETTER_PHRASE_GAPS_MS: [number, number] = [2000, 0];

export interface GameHostProps {
  lesson: ResolvedLesson;
  /** Game cần chạy; mặc định `lesson.games[0]`. */
  step?: ResolvedGameStep;
  /** Game này xong; phát đúng một lần. Outro/Celebration/completeLesson là việc của bên điều phối. */
  onComplete(): void;
  onExit(): void;
  /** Về bản đồ chủ đề của bài đang chơi (nút Back, giữ ~1s). */
  onBack?(): void;
  /** Vòng bắt đầu (0-based); chỉ QA truyền, bản thường để undefined. */
  startRound?: number;
}

/** Step hiệu lực: `step` tường minh > `lesson.games[0]` > dựng từ field cũ của bài (bài chưa chuẩn hoá). */
export function resolveStep(lesson: ResolvedLesson, step?: ResolvedGameStep): ResolvedGameStep {
  return (
    step ??
    lesson.games?.[0] ?? {
      gameType: lesson.gameType,
      params: (lesson.params ?? {}) as Record<string, unknown>,
      items: lesson.items,
    }
  );
}

export function lessonAudioRefs(lesson: ResolvedLesson, items: LearningItem[] = lesson.items): string[] {
  // Chỉ warm clip chạm/phản hồi (mỗi player warm giữ một ExoPlayer); intro/outro/prompt/nhạc nền phát một lần nên tạo lúc cần.
  const refs: (string | undefined)[] = [CORRECT_SFX, 'sfx/boing'];
  for (const it of items) refs.push(it.audioEn);
  for (const it of items) refs.push(it.sfx);
  // Câu thoại có {item}: clip thật là `<ref>-a` / `<ref>-b` (chỉ ref có trong assetMap mới được dựng player).
  for (const r of itemPromptRefs) refs.push(itemPartRef(r, 'a'), itemPartRef(r, 'b'));
  return refs.filter(Boolean) as string[];
}

export function GameHost({ lesson, step: stepProp, onComplete, onExit, onBack, startRound }: GameHostProps) {
  const step = useMemo(() => resolveStep(lesson, stepProp), [lesson, stepProp]);
  const gameType = step.gameType;
  const def = useMemo(() => getGame(gameType), [gameType]);
  const params = useMemo(() => def.paramsSchema.parse(step.params ?? {}), [def, step.params]);
  const isVideo = gameType === 'video';
  // Game chỉ được thấy các mục của ĐÚNG bước này (bài ôn khai itemIds riêng cho từng game), kể cả khi đọc `lesson.items`.
  const gameLesson = useMemo(() => ({ ...lesson, items: step.items }), [lesson, step]);
  const sessionState = useSessionState();
  const { margin, edge } = useScreenMetrics();
  const warned = useRef(false);
  const systemMuted = useSystemMuted();

  const [phase, setPhase] = useState<'loading' | 'playing' | 'done'>('loading');
  const [targetRef, setTargetRef] = useState<React.RefObject<ViewHandle | null> | null>(null);
  const [hintOpts, setHintOpts] = useState<HintOptions | undefined>();
  const [flash, setFlash] = useState(false);
  const [backdrop, setBackdrop] = useState<SceneBackdrop | null>(null);
  const [pointing, setPointing] = useState(false);
  // (onTouchMove: kéo-thả báo kết quả lúc nhả tay, trước khi onTouchEnd của View này chạy, nên cần vị trí mới nhất khi kéo.)
  // Dấu ✓/✗ hiện tại điểm bé vừa chạm/thả (nếu có chạm gần đây), không thì giữa màn hình.
  const [mark, setMark] = useState<{ id: number; kind: 'correct' | 'wrong'; x: number; y: number } | null>(null);
  const [sparkle, setSparkle] = useState<{ id: number; x: number; y: number; streak: number } | null>(null);
  const lastTouch = useRef<{ x: number; y: number; t: number } | null>(null);
  const markSeq = useRef(0);
  const screen = useRef({ width: 0, height: 0 });
  const trackTouch = (e: GestureResponderEvent) => {
    lastTouch.current = { ...toStagePoint({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }), t: Date.now() };
  };
  const promptRef = useRef<string | undefined>(lesson.script?.prompt);
  const wrongTotal = useRef(0);
  const roundWrongs = useRef(0);
  const currentItemId = useRef<string | undefined>(undefined);
  const hasTargetRef = useRef(false);
  const streakRef = useRef(0);
  const hintFired = useRef<{ prompt: boolean; point: boolean }>({ prompt: false, point: false });
  /** Lời nhắc bằng giọng khi bé để yên: CHỈ MỘT LẦN cho cả màn chơi (mọi lượt); sau đó chỉ còn gợi ý hình. */
  const reminded = useRef(false);
  const adaptiveTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const itemSeq = useRef(0);
  const busy = useRef(false);
  const busyKind = useRef<'correct' | 'wrong'>('wrong');
  const answerSeq = useRef(0);
  const alive = useRef(true);
  const completed = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const lastTapped = useRef<LearningItem | undefined>(undefined);

  const clearAdaptiveTimers = useCallback(() => {
    adaptiveTimers.current.forEach(clearTimeout);
    adaptiveTimers.current = [];
  }, []);

  const say = useCallback(
    (ref: string, opts?: { channel?: 'voice' | 'sfx'; interrupt?: boolean; track?: boolean; fresh?: boolean }) => AudioManager.play(ref, opts),
    [],
  );

  // Phản hồi khi đúng: chỉ tiếng chuông 'ting' (không xếp hàng, không chờ phát xong) rồi dừng ngắn.
  const cheer = useCallback(async () => {
    say(CORRECT_SFX, { channel: 'sfx' });
    await new Promise<void>((r) => setTimeout(r, CORRECT_PAUSE_MS));
  }, [say]);

  // Vòng đời: preload -> playing (không intro/hướng dẫn mẫu: game tự đọc câu của lượt, không gì chen vào); dọn dẹp khi rời bài.
  useEffect(() => {
    alive.current = true;
    completed.current = false;
    reminded.current = false;
    (async () => {
      const refs = lessonAudioRefs(lesson, step.items);
      perfMark('preload-start', String(refs.length));
      await AudioManager.preload(refs);
      perfMark('preload-done');
      getSessionTimer().start();
      if (lesson.music) AudioManager.play(lesson.music, { channel: 'music' });
      if (!alive.current) return;
      setPhase('playing');
    })();
    return () => {
      alive.current = false;
      clearAdaptiveTimers();
      if (flashTimer.current) clearTimeout(flashTimer.current);
      clearSpeaking();
      // Đã hoàn thành game: chỉ tắt nhạc nền; không cắt thoại của bên điều phối (outro/Celebration) vừa mở.
      if (completed.current) AudioManager.stopMusic();
      else AudioManager.stopAll();
      AudioManager.unload();
    };
  }, [lesson, step, clearAdaptiveTimers]);

  // Về foreground sau cuộc gọi/chuyển nền: App đã stopAll khi ra nền nên bật lại nhạc nền của bài.
  useEffect(() => {
    if (!lesson.music) return undefined;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && alive.current) AudioManager.play(lesson.music as string, { channel: 'music' });
    });
    return () => sub.remove();
  }, [lesson.music]);

  // Báo trước 2 phút: giọng + icon mặt trời lặn (một lần mỗi bài).
  useEffect(() => {
    if (sessionState === 'warning' && !warned.current) {
      warned.current = true;
      AudioManager.play('vi/timer-warning');
    }
  }, [sessionState]);

  const clearHints = useCallback(() => {
    setPointing(false);
  }, []);

  const onLevel = useCallback(
    (level: HintLevel) => {
      if (!alive.current) return;
      switch (level) {
        case 'prompt': {
          hintFired.current.prompt = true;
          if (reminded.current) break;
          const p = promptRef.current ?? HINT_BY_TYPE[gameType];
          if (p) {
            reminded.current = true;
            qaEvent('reminder', { gameType });
            say(p);
          }
          break;
        }
        case 'flash':
          setFlash(true);
          if (flashTimer.current) clearTimeout(flashTimer.current);
          flashTimer.current = setTimeout(() => alive.current && setFlash(false), FLASH_MS);
          break;
        case 'point':
          hintFired.current.point = true;
          setPointing(true);
          break;
      }
    },
    [gameType, say],
  );

  const armAdaptiveScaffold = useCallback(() => {
    clearAdaptiveTimers();
    if (phaseRef.current !== 'playing' || isVideo || !hintsEnabled() || !hasTargetRef.current) return;
    if (!isAdaptiveScaffoldActive(currentItemId.current, roundWrongs.current, useProgress.getState().itemMastery)) return;
    const tPrompt = setTimeout(() => {
      if (!alive.current || hintFired.current.prompt) return;
      onLevel('flash');
      onLevel('prompt');
    }, scaledMs(ADAPTIVE_PROMPT_MS));
    const tPoint = setTimeout(() => {
      if (!alive.current || hintFired.current.point) return;
      onLevel('point');
    }, scaledMs(ADAPTIVE_POINT_MS));
    adaptiveTimers.current.push(tPrompt, tPoint);
  }, [clearAdaptiveTimers, isVideo, onLevel]);

  const hint = useHintController({ onLevel, enabled: phase === 'playing' && !isVideo });

  const api: GameApi = useMemo(
    () => ({
      setHintTarget(ref, promptVoice, opts, meta) {
        setTargetRef(ref);
        setHintOpts(opts);
        if (promptVoice) promptRef.current = promptVoice;
        hasTargetRef.current = !!ref;
        hintFired.current = { prompt: false, point: false };
        if (meta?.itemId && meta.itemId !== currentItemId.current) {
          currentItemId.current = meta.itemId;
          roundWrongs.current = 0;
        } else if (!ref) {
          currentItemId.current = undefined;
          roundWrongs.current = 0;
        }
        qaEvent('round_start', { gameType });
        setPointing(false);
        hint.reset();
        armAdaptiveScaffold();
      },
      reportInteraction() {
        qaEvent('tap_in');
        hint.reportInteraction();
        armAdaptiveScaffold();
      },
      async reportAnswer(correct, tapped) {
        // Khoá đa chạm; riêng chạm ĐÚNG khi đang phản hồi chạm SAI thì được ưu tiên (hiện ✓, khen, sang lượt mới).
        const wasWrongBusy = correct && busy.current && busyKind.current === 'wrong';
        if (busy.current && !wasWrongBusy) return;
        perfMark('answer', String(correct));
        qaEvent('feedback', { correct });
        const seq = ++answerSeq.current;
        const stale = () => answerSeq.current !== seq;
        busy.current = true;
        busyKind.current = correct ? 'correct' : 'wrong';
        lastTapped.current = tapped;
        const lt = lastTouch.current;
        const recent = lt && Date.now() - lt.t < 2000;
        const { width, height } = screen.current;
        const markX = recent ? lt.x : width / 2;
        const markY = recent ? lt.y : height / 2;
        setMark({
          id: ++markSeq.current,
          kind: correct ? 'correct' : 'wrong',
          x: markX,
          y: markY,
        });
        try {
          if (correct) {
            if (wasWrongBusy) AudioManager.stopVoice?.();
            const firstTry = roundWrongs.current === 0;
            roundWrongs.current = 0;
            if (tapped) useProgress.getState().recordItemOutcome?.(tapped.id, firstTry);
            const nextStreak = firstTry ? streakRef.current + 1 : 1;
            streakRef.current = nextStreak;
            setSparkle({ id: markSeq.current, x: markX, y: markY, streak: nextStreak });
            clearAdaptiveTimers();
            clearHints();
            hint.reset();
            await cheer();
            if (!alive.current) return;
          } else {
            roundWrongs.current += 1;
            streakRef.current = 0;
            hint.reportWrong();
            armAdaptiveScaffold();
            wrongTotal.current += 1;
            say('sfx/boing', { channel: 'sfx' });
            if (tapped) await withTimeout(say(tapped.audioEn, { interrupt: true }), SAY_MAX_MS);
            if (stale() || !alive.current) return;
            const gentle = wrongTotal.current % 3 === 1;
            const next = gentle ? pickNoRepeat(GENTLE_WRONG_IDS, undefined) : promptRef.current;
            if (next) await withTimeout(say(next), SAY_MAX_MS);
            if (stale() || !alive.current) return;
            await new Promise((r) => setTimeout(r, WRONG_LOCK_MS));
          }
        } finally {
          if (!stale()) busy.current = false;
        }
      },
      say,
      async sayItem(item, opts) {
        const my = ++itemSeq.current; // lần đọc mới huỷ chuỗi đọc chữ cái đang chờ
        const still = () => alive.current && itemSeq.current === my;
        const token = nextSpeakingToken();
        setSpeaking(item.id, token);
        try {
          if (opts?.withPhrase && item.audioEnPhrase) {
            // Chữ cái kiểu giáo viên: "A" … "as in apple" … "A" (ghép từ 2 clip riêng, quãng lặng chỉnh trong app).
            const [gap1, gap2] = item.phraseGapsMs ?? LETTER_PHRASE_GAPS_MS;
            const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
            if (item.sfx) say(item.sfx, { channel: 'sfx' });
            await say(item.audioEn, { interrupt: true, track: true });
            if (!still()) return;
            await wait(gap1);
            if (!still()) return;
            await say(item.audioEnPhrase);
            if (!still()) return;
            await wait(gap2);
            if (!still()) return;
            await say(item.audioEn);
            return;
          }
          const tasks = [say(item.audioEn, { interrupt: true, track: true })];
          if (item.sfx) tasks.push(say(item.sfx, { channel: 'sfx' }));
          await Promise.all(tasks);
        } finally {
          clearSpeaking(token); // chỉ xoá nếu chưa có lần đọc mới thay id
        }
      },
      async sayPromptWithItem(ref, item) {
        const my = ++itemSeq.current; // lần gọi mới (hoặc sayItem) huỷ chuỗi cũ
        const still = () => alive.current && itemSeq.current === my;
        // Clip thiếu (phần rỗng/chưa sinh) được AudioManager bỏ qua ngay; mỗi bước có trần chờ để không treo chuỗi.
        await withTimeout(say(itemPartRef(ref, 'a'), { interrupt: true }), SAY_MAX_MS);
        if (!still()) return;
        const token = nextSpeakingToken();
        setSpeaking(item.id, token);
        try {
          // NGHI VẤN (chưa chứng minh): trên Samsung A22, lần phát đầu của player dựng sẵn đôi khi báo "đang phát" mà không ra tiếng
          // (2026-11-28: log không thấy AudioTrack của lần phát đó). Trong câu hướng dẫn không cần độ trễ thấp nên tạo player mới như hai clip tiếng Việt.
          await withTimeout(say(item.audioEn, { track: true, fresh: true }), SAY_MAX_MS);
        } finally {
          clearSpeaking(token);
        }
        if (!still()) return;
        await withTimeout(say(itemPartRef(ref, 'b')), SAY_MAX_MS);
      },
      complete() {
        if (!alive.current || completed.current) return; // chỉ hoàn thành một lần (đa chạm)
        completed.current = true;
        clearAdaptiveTimers();
        setPhase('done');
        hint.reset();
        getSessionTimer().turnFinished();
        onCompleteRef.current();
      },
      get shouldWrapUp() {
        return getSessionTimer().shouldWrapUp;
      },
      turnFinished() {
        getSessionTimer().turnFinished();
      },
    }),
    [say, cheer, hint, clearHints, gameType, armAdaptiveScaffold, clearAdaptiveTimers],
  );

  const showTarget = pointing || flash;
  const highlighted = flash || pointing;
  const hlInit = useRef(true);
  useEffect(() => {
    if (hlInit.current) {
      hlInit.current = false;
      return;
    }
    qaEvent(highlighted ? 'highlight_on' : 'highlight_off', { src: 'hint' });
  }, [highlighted]);
  const rect = useTargetRect(targetRef, showTarget);
  const scene = assets.image(lesson.scene);
  const Game = def.Component;

  return (
    <View
      style={styles.root}
      testID="game-host"
      onLayout={(e) => {
        screen.current = e.nativeEvent.layout;
      }}
      onTouchStart={trackTouch}
      onTouchMove={trackTouch}
      onTouchEnd={trackTouch}
    >
      {backdrop ? (
        <FullScreenBackdrop backdrop={backdrop} />
      ) : scene !== undefined ? (
        <Image source={scene} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <SceneBackground scene="play" />
      )}
      {phase !== 'loading' && (
        // Vùng chơi nằm trong lề an toàn (notch, tay bé cầm máy); cảnh nền vẫn tràn màn.
        // flexShrink: 1 là bắt buộc: Yoga giữ lại flex-basis tính theo lề CŨ (flex: 1 không tự co), nên khi cửa sổ
        // thấp đi (xoay dọc → ngang) sân chơi giữ chiều cao = tổng lề cũ và vật bị đẩy ra ngoài màn.
        <View style={{ flex: 1, flexShrink: 1, paddingLeft: margin.left, paddingRight: margin.right, paddingTop: margin.top, paddingBottom: margin.bottom }}>
          <LabelBudgetProvider max={MANY_LABEL_GAMES.includes(gameType) ? MAX_LABELS_COUNT_GAME : MAX_LABELS_PER_SCREEN}>
            <SceneCalmContext.Provider value={highlighted}>
              <BackdropHostContext.Provider value={setBackdrop}>
                <Game lesson={gameLesson} step={step} params={params} api={api} startRound={startRound} />
              </BackdropHostContext.Provider>
            </SceneCalmContext.Provider>
          </LabelBudgetProvider>
        </View>
      )}
      <Highlight rect={rect} visible={highlighted} strong={pointing} />
      <PointerArrow rect={rect} visible={pointing} avoid={hintOpts?.avoid} />
      <QaMarker id="game-ready" ready={phase === 'playing'} event="game_ready" data={{ gameType }} />
      {mark && <FeedbackMark key={mark.id} kind={mark.kind} x={mark.x} y={mark.y} onDone={() => setMark((m) => (m && m.id === mark.id ? null : m))} />}
      {sparkle && (
        <StreakSparkle
          key={`sp-${sparkle.id}`}
          x={sparkle.x}
          y={sparkle.y}
          streak={sparkle.streak}
          onDone={() => setSparkle((s) => (s && s.id === sparkle.id ? null : s))}
        />
      )}
      {(sessionState === 'warning' || sessionState === 'ending') && (
        <View style={[styles.sunset, { top: edge.top + 8, right: edge.right + 72 }]} testID="timer-warning-icon" pointerEvents="none">
          <SunsetIcon />
        </View>
      )}
      <VolumeWarning muted={systemMuted} style={{ top: navCornerTop(edge) + 20, left: edge.left + navCornerWidth(onBack ? 2 : 1) + 24 }} />
      <NavCorner
        onHome={() => {
          AudioManager.stopAll();
          onExit();
        }}
        onBack={
          onBack &&
          (() => {
            AudioManager.stopAll();
            onBack();
          })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  sunset: { position: 'absolute', top: 24, right: 96 },
});
