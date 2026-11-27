import type { ComponentType, RefObject } from 'react';
import type { HintOptions, ViewHandle } from '../../core/guidance';
import type { ZodType } from 'zod';
import type { GameTypeV2, LearningItem } from '../../core/content/schema';
import type { ResolvedGameStep, ResolvedLesson } from '../../core/content';

export type GameSlot = 'G1' | 'G2' | 'G3';

export interface GameDefinition<P = unknown> {
  type: GameTypeV2;
  /** Vị trí được phép trong bài thường (bài review có tập slot riêng, do schema kiểm tra). */
  slots: GameSlot[];
  paramsSchema: ZodType<P>;
  itemRules: {
    min: number;
    max: number;
    kinds: LearningItem['kind'][];
    /** Luật riêng (dãy 1..to của count, ≤ 9 của trace-letter…); trả về danh sách lỗi (rỗng = hợp lệ). */
    validate?(items: LearningItem[], params: P): string[];
  };
  /** Hướng dẫn mềm ≈ ≤ 90 giây (chỉ cảnh báo, không fail). */
  estimatedSeconds: number;
  Component: ComponentType<GameProps<P>>;
}

const ALL_KINDS: LearningItem['kind'][] = ['word', 'letter', 'number', 'phrase'];

/** Định nghĩa game cũ (7 loại) chưa khai báo luật V2: điền mặc định rộng; T093 thay bằng khai báo thật. */
export type LegacyGameDefinition<P> = Omit<GameDefinition<P>, 'slots' | 'estimatedSeconds' | 'itemRules'> &
  Partial<Pick<GameDefinition<P>, 'slots' | 'estimatedSeconds'>> & {
    itemRules?: Partial<GameDefinition<P>['itemRules']>;
  };

export function defineLegacyGame<P>(def: LegacyGameDefinition<P>): GameDefinition<P> {
  return {
    ...def,
    slots: def.slots ?? ['G1', 'G2', 'G3'],
    estimatedSeconds: def.estimatedSeconds ?? 60,
    itemRules: { min: 1, max: 99, kinds: ALL_KINDS, ...def.itemRules },
  };
}

export interface GameProps<P> {
  lesson: ResolvedLesson;
  /** Game đang chạy: loại, params, mục hiệu lực, script. */
  step: ResolvedGameStep;
  params: P;
  api: GameApi;
  /** Vòng bắt đầu (0-based). Chỉ QA truyền vào; game không có vòng thì bỏ qua. */
  startRound?: number;
}

/** Ép vòng bắt đầu về [0, total-1]; giá trị không hợp lệ -> 0. */
export function clampStartRound(startRound: number | undefined, total: number): number {
  if (!startRound || !Number.isFinite(startRound) || total <= 0) return 0;
  return Math.max(0, Math.min(Math.floor(startRound), total - 1));
}

export type AudioOrVoiceRef = string;

export interface HintTargetMeta {
  /** Id mục mục tiêu của lượt hiện tại để theo dõi thành thạo và gợi ý thích ứng. */
  itemId?: string;
}

export interface GameApi {
  /** Đặt mục tiêu hiện tại để hệ thống gợi ý biết chỉ vào đâu (bắt đầu lượt mới). */
  setHintTarget(
    ref: RefObject<ViewHandle | null> | null,
    promptVoice?: AudioOrVoiceRef,
    opts?: HintOptions,
    meta?: HintTargetMeta,
  ): void;
  /** Báo bé vừa tương tác hợp lệ (reset đồng hồ gợi ý). */
  reportInteraction(): void;
  /** Kết quả một lần chọn; host xử lý khen/nhẹ nhàng + đếm lần sai. Resolve khi phản hồi xong. */
  reportAnswer(correct: boolean, tappedItem?: LearningItem): Promise<void>;
  /** Phát audio qua AudioManager (không chồng giọng). */
  say(ref: AudioOrVoiceRef, opts?: { channel?: 'voice' | 'sfx'; interrupt?: boolean }): Promise<void>;
  /**
   * Phát từ vựng EN của một mục (kèm sfx nếu có). `withPhrase`: với chữ cái có `audioEnPhrase`, đọc kiểu giáo viên
   * "A … as in apple … A" (chậm, chỉ dùng khi bé không cần phản hồi nhanh, vd tap-to-hear); mặc định chỉ đọc tên chữ.
   * Đồng thời đặt `speakingItemId` (hook `useSpeakingItem`) để ContentLabel highlight đúng lúc giọng đọc.
   */
  sayItem(item: LearningItem, opts?: { withPhrase?: boolean }): Promise<void>;
  /**
   * Phát câu thoại VI có `{item}`: `<ref>-a` → EN của `item` → `<ref>-b` (clip thiếu/rỗng bị bỏ qua).
   * Đặt `speakingItemId` trong lúc đọc EN; lần gọi mới (hoặc `sayItem`) huỷ chuỗi cũ.
   */
  sayPromptWithItem(ref: AudioOrVoiceRef, item: LearningItem): Promise<void>;
  /** Báo GAME NÀY xong (không phải cả bài): host phát `onComplete` đúng một lần cho bên điều phối. */
  complete(): void;
  /** true khi session đang 'ending': game nên kết thúc ở vòng hiện tại. */
  readonly shouldWrapUp: boolean;
  /** Báo lượt hiện tại đã xong (để phiên 'ending' khoá ngay). */
  turnFinished(): void;
}
