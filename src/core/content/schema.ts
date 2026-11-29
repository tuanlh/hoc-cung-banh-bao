import { z } from 'zod';

/** Chữ nội dung hiển thị (en/phrase/letter) — data-model v1.4: chỉ Latin cơ bản + dấu câu đơn giản. */
const CONTENT_TEXT = /^[A-Za-z0-9 '!?.,-]+$/;
const kebab = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id phải là kebab-case ASCII');

export const GAME_TYPES = [
  'tap-to-hear', 'find-it', 'count', 'drag-match', 'pop-balloons', 'talk-scene', 'video',
] as const;
export const GameTypeSchema = z.enum(GAME_TYPES);
export type GameType = z.infer<typeof GameTypeSchema>;

/**
 * v1.4.0 (T084): 12 loại; spec 003 thêm 12 loại chuyển động (tổng 24). Tách riêng khỏi GAME_TYPES (7 loại cũ) để các `Record<GameType, …>` ở engine/ITEM_RULES
 * không vỡ typecheck trước khi T092/T104–T109 mở rộng; khi đó hợp nhất rồi xoá GAME_TYPES_V2.
 */
export const GAME_TYPES_V2 = [
  ...GAME_TYPES, 'shadow-match', 'feed-mascot', 'memory-match', 'jigsaw', 'trace-letter',
  'peekaboo', 'explore-scene', 'fishing', 'mole-peek', 'catch-gift', 'drive-path',
  'train-load', 'connect-dots', 'sort-baskets', 'phonics-pair', 'stack-tower', 'rhythm-drum',
] as const;
export const GameTypeV2Schema = z.enum(GAME_TYPES_V2);
export type GameTypeV2 = z.infer<typeof GameTypeV2Schema>;

export const ImageRefSchema = z.string().min(1).regex(/^[a-z0-9\-/]+$/);
export const AudioRefSchema = z.string().regex(/^(en|vi|sfx|music)\/[a-z0-9-]+$/);
export const VideoRefSchema = z.string().regex(/^[a-z0-9\-/]+$/);

/** Câu thoại: tham chiếu id có sẵn hoặc viết inline (tool sinh id + audio). */
export const InlineVoiceSchema = z.object({ vi: z.string().min(1) });
export const VoiceRefSchema = z.union([AudioRefSchema, InlineVoiceSchema]);

export const ItemKindSchema = z.enum(['word', 'letter', 'number', 'phrase']);
export const StyleSchema = z.enum(['realistic-soft', 'cute-cartoon']);

export const LearningItemSchema = z
  .object({
    id: kebab,
    en: z.string().min(1).regex(CONTENT_TEXT, "en chỉ gồm [A-Za-z0-9 '!?.,-]"),
    vi: z.string().min(1),
    kind: ItemKindSchema,
    image: ImageRefSchema.optional(),
    scene: ImageRefSchema.optional(),
    audioEn: AudioRefSchema,
    /** Chữ cái: đoạn "as in apple" đọc riêng; app tự nối `audioEn` + khoảng lặng + phrase + khoảng lặng + `audioEn`. */
    audioEnPhrase: AudioRefSchema.optional(),
    /** Khoảng lặng (ms) [chữ→phrase, phrase→chữ]; mặc định [2000, 0] (xem LETTER_PHRASE_GAPS_MS ở games/engine). */
    phraseGapsMs: z.tuple([z.number().int().min(0).max(10000), z.number().int().min(0).max(10000)]).optional(),
    sfx: AudioRefSchema.optional(),
    letter: z.string().length(1).regex(CONTENT_TEXT, "letter phải khớp [A-Za-z0-9 '!?.,-]").optional(),
    value: z.number().int().min(1).max(10).optional(),
    style: StyleSchema,
  })
  .superRefine((it, ctx) => {
    if (it.kind === 'letter' && !it.letter)
      ctx.addIssue({ code: 'custom', message: 'kind=letter cần field letter' });
    if (it.kind === 'number' && it.value === undefined)
      ctx.addIssue({ code: 'custom', message: 'kind=number cần field value' });
    if (it.kind === 'phrase') {
      if (!it.image && !it.scene) ctx.addIssue({ code: 'custom', message: 'phrase cần image hoặc scene' });
    } else if (!it.image) {
      ctx.addIssue({ code: 'custom', message: 'item cần image' });
    }
  });
export type LearningItem = z.infer<typeof LearningItemSchema>;

export const TopicSchema = z.object({
  id: kebab,
  order: z.number().int(),
  icon: ImageRefSchema,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  introVoice: VoiceRefSchema,
  nameVoiceEn: AudioRefSchema,
  lessons: z.array(kebab).min(1),
  /** Id cuộc gọi cô giáo (spec 002); phải bằng `id` của chủ đề và có trong content/teacher-call/manifest.json. */
  teacherCall: kebab.optional(),
});
export type Topic = z.infer<typeof TopicSchema>;

export const LessonScriptSchema = z.object({
  intro: VoiceRefSchema,
  prompt: VoiceRefSchema.optional(),
  outro: VoiceRefSchema.optional(),
  hints: z.record(z.string(), VoiceRefSchema).optional(),
});

/**
 * LESSON SCHEMA — SONG SONG v1/v2 (T084).
 * - `LegacyLessonSchema` (= `LessonSchema`, `Lesson`): dạng CŨ (gameType/params/items cấp bài). 29 bài JSON hiện có,
 *   tools/build-content, validate-content, loader và engine vẫn dùng dạng này cho tới khi T115–T120 migrate nội dung.
 * - `LessonSchemaV2` (`LessonV2`): dạng mới v1.4.0 (kind/order/itemIds/games[3]). Chưa ai dùng; T087/T088 sẽ chuyển
 *   tools sang V2 rồi xoá Legacy + alias `LessonSchema` → trỏ V2. Luật slot (superRefine) là T085, không làm ở đây.
 */
export const LegacyLessonSchema = z.object({
  id: kebab,
  topicId: kebab,
  gameType: GameTypeSchema,
  items: z.array(kebab).min(1),
  /** Id item có ảnh đại diện trên bản đồ bài (mặc định items[0]). */
  thumbnail: kebab.optional(),
  scene: ImageRefSchema.optional(),
  music: AudioRefSchema.optional(),
  params: z.record(z.string(), z.unknown()).default({}),
  script: LessonScriptSchema,
  reward: kebab,
  estimatedMinutes: z.number().max(5),
});
/** @deprecated alias dạng cũ, đổi sang V2 ở T087. */
export const LessonSchema = LegacyLessonSchema;
export type Lesson = z.infer<typeof LegacyLessonSchema>;

export const GameStepSchema = z.object({
  gameType: GameTypeV2Schema,
  params: z.record(z.string(), z.unknown()).default({}),
  /** Tập con của lesson.itemIds (kiểm ở T085). */
  itemIds: z.array(kebab).min(1).optional(),
  script: z.object({ intro: VoiceRefSchema.optional() }).optional(),
});
export type GameStep = z.infer<typeof GameStepSchema>;

export const LessonKindSchema = z.enum(['lesson', 'review']);

/** Slot bài thường / bài review (T085 b, e). */
export const NORMAL_SLOTS: readonly [readonly GameTypeV2[], readonly GameTypeV2[], readonly GameTypeV2[]] = [
  ['tap-to-hear', 'talk-scene', 'video', 'peekaboo', 'explore-scene'],
  ['find-it', 'shadow-match', 'pop-balloons', 'feed-mascot', 'fishing', 'mole-peek', 'catch-gift'],
  ['memory-match', 'drag-match', 'jigsaw', 'trace-letter', 'count', 'drive-path', 'sort-baskets', 'train-load', 'connect-dots', 'phonics-pair', 'stack-tower'],
];
/** Bài review: ôn bằng nhận diện rồi vận dụng (spec 003). */
export const REVIEW_SLOTS: readonly [readonly GameTypeV2[], readonly GameTypeV2[], readonly GameTypeV2[]] = [
  ['find-it', 'fishing'],
  ['memory-match', 'drive-path', 'catch-gift', 'sort-baskets', 'rhythm-drum', 'phonics-pair'],
  ['memory-match', 'drag-match', 'catch-gift', 'sort-baskets'],
];

type ItemKindV2 = z.infer<typeof ItemKindSchema>;
const ALL_KINDS: readonly ItemKindV2[] = ['word', 'letter', 'number', 'phrase'];

/** ITEM_RULES cho 12 loại (T085 d): số mục hiệu lực + loại mục cho phép. */
export const ITEM_RULES_V2: Record<GameTypeV2, { min: number; max: number; kinds: readonly ItemKindV2[] }> = {
  'tap-to-hear': { min: 3, max: 6, kinds: ['word', 'letter', 'number'] },
  'talk-scene': { min: 1, max: 4, kinds: ['phrase'] },
  video: { min: 1, max: 1, kinds: ALL_KINDS },
  'find-it': { min: 2, max: 6, kinds: ALL_KINDS },
  'shadow-match': { min: 2, max: 6, kinds: ['word'] },
  'pop-balloons': { min: 2, max: 6, kinds: ALL_KINDS },
  'feed-mascot': { min: 2, max: 4, kinds: ['word', 'phrase'] },
  'memory-match': { min: 2, max: 6, kinds: ALL_KINDS },
  'drag-match': { min: 3, max: 4, kinds: ['word'] },
  jigsaw: { min: 1, max: 6, kinds: ['word', 'letter', 'phrase'] },
  'trace-letter': { min: 1, max: 3, kinds: ['letter', 'number'] },
  count: { min: 1, max: 10, kinds: ['number'] },
  peekaboo: { min: 2, max: 6, kinds: ALL_KINDS },
  'explore-scene': { min: 2, max: 6, kinds: ['word', 'phrase'] },
  fishing: { min: 2, max: 6, kinds: ALL_KINDS },
  'mole-peek': { min: 2, max: 6, kinds: ALL_KINDS },
  'catch-gift': { min: 2, max: 6, kinds: ALL_KINDS },
  'drive-path': { min: 2, max: 6, kinds: ALL_KINDS },
  'train-load': { min: 2, max: 10, kinds: ['word', 'number'] },
  'connect-dots': { min: 1, max: 10, kinds: ['number', 'letter'] },
  'sort-baskets': { min: 3, max: 6, kinds: ['word'] },
  'phonics-pair': { min: 2, max: 6, kinds: ['letter'] },
  'stack-tower': { min: 3, max: 10, kinds: ['number', 'letter'] },
  'rhythm-drum': { min: 1, max: 10, kinds: ['number'] },
};

/** Kiểm param nếu có mặt (thiếu = dùng mặc định của game, không lỗi). */
function checkParams(tag: string, g: GameStep, n: number, errs: string[]): void {
  const p = g.params as Record<string, unknown>;
  const has = (k: string) => p[k] !== undefined;
  const num = (k: string) => Number(p[k]);
  const range = (k: string, lo: number, hi: number) => {
    if (has(k) && !(Number.isInteger(num(k)) && num(k) >= lo && num(k) <= hi))
      errs.push(`${tag}: ${k} phải nguyên ${lo}–${hi}`);
  };
  const oneOf = (k: string, vals: unknown[]) => {
    if (has(k) && !vals.includes(p[k])) errs.push(`${tag}: ${k} phải thuộc ${vals.join('|')}`);
  };
  switch (g.gameType) {
    case 'tap-to-hear': range('perScene', 1, 4); break;
    case 'find-it':
      oneOf('choices', [2, 3]);
      if (has('choices') && num('choices') > n) errs.push(`${tag}: choices ${num('choices')} > số mục ${n}`);
      range('rounds', 1, 4); break;
    case 'shadow-match': oneOf('choices', [2, 3]); range('rounds', 1, 4); break;
    case 'pop-balloons':
      range('balloons', 3, 5); range('rounds', 1, 4); oneOf('speed', ['slow']); oneOf('skin', ['balloon', 'bubble', 'lantern']);
      if (has('maxOnScreen') && !(num('maxOnScreen') <= 4)) errs.push(`${tag}: maxOnScreen phải ≤ 4`);
      break;
    case 'feed-mascot': oneOf('choices', [2, 3]); range('rounds', 2, 4); oneOf('mode', ['eat', 'give']); break;
    case 'memory-match':
      oneOf('pairs', [2]); range('rounds', 1, 3);
      if (has('rounds') && num('rounds') > Math.ceil(n / 2))
        errs.push(`${tag}: rounds ${num('rounds')} > ⌈${n}/2⌉`);
      break;
    case 'drag-match':
      oneOf('target', ['basket', 'shadow', 'home']);
      if (has('snapRadiusDp') && !(num('snapRadiusDp') >= 80)) errs.push(`${tag}: snapRadiusDp phải ≥ 80`);
      break;
    case 'jigsaw': oneOf('pieces', [2, 3]); range('rounds', 1, 3); break;
    case 'trace-letter': range('rounds', 1, 3); oneOf('fallbackAfterWrong', [2]); break;
    case 'count': range('to', 1, 10); oneOf('from', [1]); break;
    case 'peekaboo': range('perPage', 2, 3); break;
    case 'explore-scene': oneOf('scene', ['park', 'farm', 'kitchen', 'playroom']); break;
    case 'fishing':
    case 'mole-peek':
    case 'catch-gift':
    case 'drive-path':
    case 'phonics-pair':
      oneOf('choices', [2, 3]);
      if (has('choices') && num('choices') > n) errs.push(`${tag}: choices ${num('choices')} > số mục ${n}`);
      range('rounds', 1, 4); break;
    case 'train-load': range('rounds', 1, 4); oneOf('choices', [2, 3]); break;
    case 'connect-dots': range('minDots', 3, 8); break;
    case 'stack-tower': range('blocks', 3, 4); break;
    case 'rhythm-drum': range('rounds', 1, 4); break;
    default: break;
  }
}

/** Luật theo từng bài, không cần danh sách item (T085 a–e per-lesson). */
function lessonStructureErrors(l: z.infer<typeof LessonObjectV2>): string[] {
  const errs: string[] = [];
  const types = l.games.map((g) => g.gameType);
  if (new Set(types).size !== 3) errs.push(`${l.id}: 3 gameType phải đôi một khác nhau`);

  if (l.kind === 'review') {
    if (l.id !== `${l.topicId}-review`) errs.push(`${l.id}: review phải có id ${l.topicId}-review`);
    if (l.itemIds.length < 4 || l.itemIds.length > 6) errs.push(`${l.id}: review cần 4–6 mục`);
    types.forEach((t, i) => {
      if (!REVIEW_SLOTS[i].includes(t)) errs.push(`${l.id}: review G${i + 1} không được là ${t}`);
    });
  } else {
    types.forEach((t, i) => {
      if (!NORMAL_SLOTS[i].includes(t)) errs.push(`${l.id}: G${i + 1} không được là ${t}`);
    });
    if (l.itemIds.length > 6 && l.topicId !== 'numbers') errs.push(`${l.id}: chỉ numbers được quá 6 mục`);
  }

  const own = new Set(l.itemIds);
  l.games.forEach((g, i) => {
    const tag = `${l.id} G${i + 1} ${g.gameType}`;
    const eff = g.itemIds ?? l.itemIds;
    for (const id of g.itemIds ?? []) if (!own.has(id)) errs.push(`${tag}: itemIds "${id}" ngoài lesson.itemIds`);
    const rule = ITEM_RULES_V2[g.gameType];
    if (eff.length < rule.min || eff.length > rule.max)
      errs.push(`${tag}: cần ${rule.min}–${rule.max} mục, có ${eff.length}`);
    checkParams(tag, g, eff.length, errs);
  });
  return errs;
}

/** Luật cần danh sách item (T085 d/g: kind, hình, dãy count, trace-letter 1–9). */
export function validateLessonItems(lesson: LessonV2, itemsById: ReadonlyMap<string, LearningItem> | Record<string, LearningItem>): string[] {
  const errs: string[] = [];
  const get = (id: string) => (itemsById instanceof Map ? itemsById.get(id) : (itemsById as Record<string, LearningItem>)[id]);
  lesson.games.forEach((g, i) => {
    const tag = `${lesson.id} G${i + 1} ${g.gameType}`;
    const ids = g.itemIds ?? lesson.itemIds;
    const items: LearningItem[] = [];
    for (const id of ids) {
      const it = get(id);
      if (!it) errs.push(`${tag}: không có item "${id}"`);
      else items.push(it);
    }
    const rule = ITEM_RULES_V2[g.gameType];
    for (const it of items)
      if (!rule.kinds.includes(it.kind)) errs.push(`${tag}: item "${it.id}" kind ${it.kind} không hợp lệ (cần ${rule.kinds.join('|')})`);
    const p = g.params as Record<string, unknown>;
    if (g.gameType === 'memory-match')
      for (const it of items) if (!it.image && !it.scene) errs.push(`${tag}: item "${it.id}" không có hình (image/scene)`);
    if (g.gameType === 'shadow-match')
      for (const it of items) if (!it.image) errs.push(`${tag}: item "${it.id}" cần image (ảnh RGBA kiểm ở validate-content)`);
    if (g.gameType === 'sort-baskets') {
      const baskets = p.baskets as { icon?: string; itemIds?: string[] }[] | undefined;
      if (!Array.isArray(baskets) || baskets.length !== 2 || baskets.some((b) => !b?.icon || !b.itemIds?.length)) errs.push(`${tag}: cần đúng 2 giỏ, mỗi giỏ có icon và itemIds`);
      else
        for (const it of items)
          if (baskets.filter((b) => b.itemIds!.includes(it.id)).length !== 1) errs.push(`${tag}: item "${it.id}" phải thuộc đúng 1 giỏ`);
    }
    if (g.gameType === 'train-load') {
      if (new Set(items.map((it) => it.kind)).size > 1) errs.push(`${tag}: không trộn số và từ`);
      else if (items[0]?.kind === 'number' && !items.some((it) => (it.value ?? 99) <= 6)) errs.push(`${tag}: cần ít nhất một số ≤ 6`);
    }
    if (g.gameType === 'rhythm-drum' && !items.some((it) => (it.value ?? 99) <= 8)) errs.push(`${tag}: cần ít nhất một số ≤ 8`);
    if (g.gameType === 'trace-letter')
      for (const it of items)
        if (it.kind === 'number' && !(it.value !== undefined && it.value >= 1 && it.value <= 9))
          errs.push(`${tag}: số "${it.id}" phải có giá trị 1–9`);
    if (g.gameType === 'feed-mascot' && items.some((it) => it.kind === 'phrase') && p.mode !== 'give')
      errs.push(`${tag}: có phrase thì mode bắt buộc 'give'`);
    if (g.gameType === 'count' && items.every((it) => it.kind === 'number')) {
      const vals = items.map((it) => it.value ?? 0).sort((a, b) => a - b);
      if (!vals.every((v, k) => v === k + 1)) errs.push(`${tag}: mục phải là dãy number-1..number-N liên tục`);
      else if (p.to !== undefined && Number(p.to) !== vals.length) errs.push(`${tag}: to phải bằng ${vals.length}`);
    }
  });
  return errs;
}

/** Luật liên bài trong một chủ đề (T085 e, f) — cần cả topic và các bài của nó. */
export function validateTopicLessons(topic: { id: string; lessons: string[] }, lessons: LessonV2[]): string[] {
  const errs: string[] = [];
  const byId = new Map(lessons.map((l) => [l.id, l]));
  topic.lessons.forEach((id, idx) => {
    const l = byId.get(id);
    if (!l) { errs.push(`${topic.id}: thiếu bài ${id}`); return; }
    if (l.topicId !== topic.id) errs.push(`${id}: topicId ${l.topicId} ≠ ${topic.id}`);
    if (l.order !== idx + 1) errs.push(`${id}: order ${l.order} ≠ vị trí ${idx + 1}`);
  });
  const mine = lessons.filter((l) => topic.lessons.includes(l.id));
  const reviews = mine.filter((l) => l.kind === 'review');
  if (reviews.length !== 1) errs.push(`${topic.id}: cần đúng 1 bài review, có ${reviews.length}`);
  if (topic.lessons[topic.lessons.length - 1] !== `${topic.id}-review`)
    errs.push(`${topic.id}: review phải đứng cuối topic.lessons`);
  const normal = mine.filter((l) => l.kind === 'lesson');
  const pool = new Set(normal.flatMap((l) => l.itemIds));
  for (const r of reviews)
    for (const id of r.itemIds) if (!pool.has(id)) errs.push(`${r.id}: itemIds "${id}" không thuộc các bài thường`);
  // G1 làm quen: kiểu mặc định của chủ đề, 'video' (bài hát), hoặc hai kiểu khám phá mới (spec 003).
  const g1: GameTypeV2[] = [topic.id === 'hello' ? 'talk-scene' : 'tap-to-hear', 'video', 'peekaboo', 'explore-scene'];
  for (const l of normal)
    if (!g1.includes(l.games[0].gameType)) errs.push(`${l.id}: G1 chủ đề ${topic.id} phải là ${g1.join('|')}`);
  return errs;
}

const LessonObjectV2 = z.object({
  id: kebab,
  topicId: kebab,
  /** 1-based, khớp vị trí trong topic.lessons (kiểm ở T085/T088). */
  order: z.number().int().min(1),
  kind: LessonKindSchema,
  /** 2–6 mục (ngoại lệ numbers tới 10). */
  itemIds: z.array(kebab).min(2).max(10),
  thumbnail: kebab.optional(),
  /** Ảnh bìa riêng cho ô bài trên bản đồ chủ đề (ưu tiên hơn ảnh của mục). */
  cover: ImageRefSchema.optional(),
  scene: ImageRefSchema.optional(),
  music: AudioRefSchema.optional(),
  /** Đúng 3 game, thứ tự G1→G2→G3. */
  games: z.tuple([GameStepSchema, GameStepSchema, GameStepSchema]),
  /** Từ constitution 2.0.0 bài không còn lời giới thiệu; `script` chỉ giữ gợi ý riêng (nếu có). */
  script: z
    .object({
      intro: VoiceRefSchema.optional(),
      outro: VoiceRefSchema.optional(),
      hints: z.record(z.string(), VoiceRefSchema).optional(),
    })
    .default({}),
  reward: kebab,
  /** Thông tin, KHÔNG có trần (cảnh báo thời lượng ở validate-content T088). */
  estimatedMinutes: z.number().positive(),
});
export const LessonSchemaV2 = LessonObjectV2.superRefine((l, ctx) => {
  for (const message of lessonStructureErrors(l)) ctx.addIssue({ code: 'custom', message });
});
export type LessonV2 = z.infer<typeof LessonSchemaV2>;

/** Topic v1.4.0: ≥ 2 bài và bài cuối là `<topicId>-review`. Topic cũ (TopicSchema) giữ nguyên tới T122. */
export const TopicSchemaV2 = TopicSchema.superRefine((t, ctx) => {
  if (t.lessons.length < 2) ctx.addIssue({ code: 'custom', message: 'topic cần ≥ 2 bài' });
  if (t.lessons[t.lessons.length - 1] !== `${t.id}-review`)
    ctx.addIssue({ code: 'custom', message: `bài cuối phải là ${t.id}-review` });
});

export const VoiceLineSchema = z.object({
  id: kebab,
  lang: z.enum(['vi', 'en']),
  text: z.string().min(1),
  purpose: z.enum([
    'greeting', 'intro', 'prompt', 'praise', 'gentle-wrong', 'hint',
    'idle-call', 'timer-warning', 'rest', 'outro', 'tutorial', 'transition',
  ]),
  file: AudioRefSchema.optional(),
});
export type VoiceLine = z.infer<typeof VoiceLineSchema>;

export const StickerSchema = z.object({
  id: kebab,
  image: ImageRefSchema,
  itemId: kebab,
  lessonId: kebab,
});
export type Sticker = z.infer<typeof StickerSchema>;

/** Số mục theo gameType (khớp contracts/game-engine.md). */
export const ITEM_RULES: Record<GameType, { min: number; max: number }> = {
  'tap-to-hear': { min: 3, max: 6 },
  'find-it': { min: 3, max: 6 },
  count: { min: 1, max: 10 },
  'drag-match': { min: 3, max: 4 },
  'pop-balloons': { min: 3, max: 6 },
  'talk-scene': { min: 1, max: 4 },
  video: { min: 1, max: 1 },
};

/** Trả về danh sách lỗi (rỗng = hợp lệ) cho quan hệ lesson ↔ gameType/params. */
export function validateLessonRules(lesson: Lesson): string[] {
  const errs: string[] = [];
  const rule = ITEM_RULES[lesson.gameType];
  const n = lesson.items.length;
  if (n < rule.min || n > rule.max)
    errs.push(`${lesson.id}: ${lesson.gameType} cần ${rule.min}–${rule.max} mục, có ${n}`);
  const p = lesson.params as Record<string, unknown>;
  if (lesson.gameType === 'count') {
    const to = Number(p.to);
    if (!(to >= 1 && to <= 10)) errs.push(`${lesson.id}: count.to phải 1–10`);
  }
  if (lesson.gameType === 'drag-match' && !(Number(p.snapRadiusDp ?? 80) >= 80))
    errs.push(`${lesson.id}: snapRadiusDp phải ≥ 80`);
  if (lesson.gameType === 'pop-balloons' && !(Number(p.maxOnScreen ?? 4) <= 4))
    errs.push(`${lesson.id}: maxOnScreen phải ≤ 4`);
  if (lesson.gameType === 'tap-to-hear' && !(Number(p.perScene ?? 4) >= 1 && Number(p.perScene ?? 4) <= 4))
    errs.push(`${lesson.id}: perScene phải 1–4`);
  if (lesson.gameType === 'find-it' && ![2, 3].includes(Number(p.choices ?? 3)))
    errs.push(`${lesson.id}: choices phải 2 hoặc 3`);
  return errs;
}

/** Ước lượng thời lượng bài (phút) = số lượt × 60 giây. */
export function estimateMinutes(lesson: Lesson): number {
  const p = lesson.params as Record<string, unknown>;
  const turns =
    lesson.gameType === 'video' ? 3
    : lesson.gameType === 'find-it' || lesson.gameType === 'pop-balloons' ? Number(p.rounds ?? lesson.items.length)
    : lesson.gameType === 'count' ? 1
    : lesson.items.length;
  return (turns * 60) / 60;
}

/** Heuristic: câu tiếng Việt có chữ thường mà hoàn toàn không có dấu → nghi thiếu dấu. */
export function looksLikeMissingDiacritics(text: string): boolean {
  const words = text.match(/\p{L}+/gu) ?? [];
  if (words.length < 4) return false;
  return !/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(text);
}
