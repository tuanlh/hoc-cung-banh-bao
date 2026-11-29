import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import {
  collectVoiceNeeds, findAsset, loadContent, loadVoiceCache, loadVoiceConfig, voiceHash, effectiveVoiceConfig, VIDEO_EXTS,
} from '../lib/content';
import type { RawContent } from '../lib/content';
import { checkTeacherCall, type TeacherCallEnv } from './teacherCall';
import { checkAntiRepeat } from './antiRepeat';
import {
  LessonSchemaV2, looksLikeMissingDiacritics, validateLessonItems, validateLessonRules, validateTopicLessons,
  type GameStep, type Lesson, type LessonV2,
} from '../../src/core/content/schema';

export interface ValidateResult { errors: string[]; warnings: string[] }
export interface ValidateOptions {
  checkQuality?: boolean;
  /** Bài legacy (dạng cũ) thành LỖI. Chưa bật trong npm script (bật sau W4). */
  strictV2?: boolean;
  /** Nội dung thay cho loadContent() (dùng trong test). */
  content?: RawContent;
  teacherCall?: TeacherCallEnv;
}

/** Ngưỡng cảnh báo mềm của estimatedMinutes (không bao giờ fail). */
export const ESTIMATED_MINUTES_WARN = 10;
/** Hướng dẫn mềm: mỗi game ≈ ≤ 90 giây. */
export const GAME_SECONDS_SOFT_LIMIT = 90;
/**
 * Bảng ước tính thời lượng mặc định (giây) — đồng bộ với GameDefinition.estimatedSeconds sau T093.
 * `perRound` × số vòng (params.rounds, hoặc `rounds` mặc định); game không theo vòng dùng `fixed`.
 */
export const GAME_TIMING: Record<string, { perRound?: number; rounds?: number; fixed?: number }> = {
  'tap-to-hear': { fixed: 45 },
  'talk-scene': { fixed: 60 },
  video: { fixed: 60 },
  'find-it': { perRound: 15, rounds: 3 },
  'shadow-match': { perRound: 15, rounds: 3 },
  'pop-balloons': { perRound: 20, rounds: 3 },
  'feed-mascot': { perRound: 18, rounds: 3 },
  'memory-match': { perRound: 35, rounds: 2 },
  'drag-match': { fixed: 60 },
  jigsaw: { perRound: 30, rounds: 2 },
  'trace-letter': { perRound: 30, rounds: 2 },
  count: { fixed: 60 },
};

export function estimateGameSeconds(g: Pick<GameStep, 'gameType' | 'params'>): number | undefined {
  const t = GAME_TIMING[g.gameType];
  if (!t) return undefined;
  if (t.perRound === undefined) return t.fixed;
  const r = Number((g.params as Record<string, unknown>).rounds);
  return t.perRound * (Number.isFinite(r) && r > 0 ? r : t.rounds ?? 1);
}

/** Trần thời lượng clip video bài hát (giây). */
export const VIDEO_MAX_SECONDS = 60;

/** Tìm file video theo src (không kèm đuôi) trong assets/video. */
function findVideoFile(src: string): string | undefined {
  for (const e of VIDEO_EXTS) {
    const f = `${process.cwd()}/assets/video/${src}${e}`;
    if (fs.existsSync(f)) return f;
  }
  return undefined;
}

/** Game video: file tồn tại, thời lượng ≤ 60s (ffprobe, nếu có), có mục ghi công trong assets/video/CREDITS.md. */
function checkVideoGame(src: string | undefined, who: string, errors: string[], warnings: string[]) {
  if (!src) { errors.push(`${who}: video thiếu params.src`); return; }
  const file = findVideoFile(src);
  if (!file) { errors.push(`${who}: thiếu file video "${src}"`); return; }
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8', timeout: 15000 });
  const dur = Number.parseFloat(String(probe.stdout ?? '').trim());
  if (probe.error || probe.status !== 0 || !Number.isFinite(dur))
    warnings.push(`${who}: không có ffprobe (hoặc đọc lỗi) — bỏ qua kiểm thời lượng video "${src}"`);
  else if (dur > VIDEO_MAX_SECONDS) errors.push(`${who}: video "${src}" dài ${dur.toFixed(1)}s > ${VIDEO_MAX_SECONDS}s`);
  const credits = `${process.cwd()}/assets/video/CREDITS.md`;
  if (!fs.existsSync(credits)) errors.push(`${who}: thiếu assets/video/CREDITS.md (ghi công video "${src}")`);
  else if (!fs.readFileSync(credits, 'utf8').includes(src)) errors.push(`${who}: assets/video/CREDITS.md chưa có mục ghi công cho video "${src}"`);
}

export async function validate(opts: ValidateOptions = {}): Promise<ValidateResult> {
  const c = opts.content ?? loadContent();
  const errors = [...c.errors];
  const warnings: string[] = [];

  const dup = (kind: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) { if (seen.has(id)) errors.push(`${kind} trùng id: ${id}`); seen.add(id); }
  };
  dup('topic', c.topics.map((t) => t.id));
  dup('item', c.items.map((i) => i.id));
  dup('lesson', [...c.lessons, ...c.lessonsV2].map((l) => l.id));
  dup('sticker', c.stickers.map((s) => s.id));

  const itemIds = new Set(c.items.map((i) => i.id));
  const lessonIds = new Set([...c.lessons, ...c.lessonsV2].map((l) => l.id));
  const topicIds = new Set(c.topics.map((t) => t.id));
  const stickerIds = new Set(c.stickers.map((s) => s.id));

  for (const t of c.topics) {
    if (t.lessons.length < 1) errors.push(`topic ${t.id}: cần ≥ 1 lesson`);
    for (const l of t.lessons) if (!lessonIds.has(l)) errors.push(`topic ${t.id}: lesson ${l} không tồn tại`);
  }
  for (const l of c.lessons) {
    if (!topicIds.has(l.topicId)) errors.push(`lesson ${l.id}: topicId ${l.topicId} không tồn tại`);
    else if (!c.topics.find((t) => t.id === l.topicId)!.lessons.includes(l.id))
      errors.push(`lesson ${l.id}: không có trong danh sách lessons của topic ${l.topicId}`);
    if (l.thumbnail && !itemIds.has(l.thumbnail)) errors.push(`lesson ${l.id}: thumbnail ${l.thumbnail} không tồn tại`);
    for (const i of l.items) if (!itemIds.has(i)) errors.push(`lesson ${l.id}: item ${i} không tồn tại`);
    if (!stickerIds.has(l.reward)) errors.push(`lesson ${l.id}: sticker ${l.reward} không tồn tại`);
    errors.push(...validateLessonRules(l as Lesson));
  }
  if (c.lessons.length) {
    if (opts.strictV2) for (const l of c.lessons) errors.push(`${l.id}: còn dạng legacy (--strict-v2)`);
    else warnings.push(`còn ${c.lessons.length} bài legacy (migrate ở W4)`);
  }

  // Bài V2 (nội dung truyền vào chưa qua loader → kiểm lại schema)
  if (opts.content) for (const l of c.lessonsV2) {
    const r = LessonSchemaV2.safeParse(l);
    if (!r.success) for (const is of r.error.issues) errors.push(`lesson ${l.id}: ${is.message}`);
  }
  const itemsById = new Map(c.items.map((i) => [i.id, i]));
  const alphaRefs = new Set<string>();
  for (const l of c.lessonsV2) {
    const topic = c.topics.find((t) => t.id === l.topicId);
    if (!topic) errors.push(`lesson ${l.id}: topicId ${l.topicId} không tồn tại`);
    else if (!topic.lessons.includes(l.id)) errors.push(`lesson ${l.id}: không có trong danh sách lessons của topic ${l.topicId}`);
    if (l.thumbnail && !itemIds.has(l.thumbnail)) errors.push(`lesson ${l.id}: thumbnail ${l.thumbnail} không tồn tại`);
    for (const i of l.itemIds) if (!itemIds.has(i)) errors.push(`lesson ${l.id}: item ${i} không tồn tại`);
    if (!stickerIds.has(l.reward)) errors.push(`lesson ${l.id}: sticker ${l.reward} không tồn tại`);
    errors.push(...validateLessonItems(l, itemsById));
    if (l.estimatedMinutes > ESTIMATED_MINUTES_WARN)
      warnings.push(`lesson ${l.id}: estimatedMinutes ${l.estimatedMinutes} > ${ESTIMATED_MINUTES_WARN} (chỉ cảnh báo)`);

    const used = new Set<string>();
    l.games.forEach((g, i) => {
      for (const id of g.itemIds ?? l.itemIds) used.add(id);
      const secs = estimateGameSeconds(g);
      if (secs !== undefined && secs > GAME_SECONDS_SOFT_LIMIT)
        warnings.push(`lesson ${l.id} G${i + 1} ${g.gameType}: ước tính ${secs}s > ${GAME_SECONDS_SOFT_LIMIT}s (chỉ cảnh báo)`);
      if (g.gameType === 'shadow-match' || g.gameType === 'jigsaw')
        for (const id of g.itemIds ?? l.itemIds) { const im = itemsById.get(id)?.image; if (im) alphaRefs.add(im); }
    });
    for (const id of l.itemIds) if (!used.has(id)) warnings.push(`lesson ${l.id}: mục ${id} không game nào dùng`);
  }
  for (const t of c.topics) {
    const ls = t.lessons.map((id) => c.lessonsV2.find((l) => l.id === id));
    if (ls.length && ls.every(Boolean)) errors.push(...validateTopicLessons(t, ls as LessonV2[]));
  }
  // Luật chống trùng chỉ có nghĩa trên bộ nội dung thật (đủ chủ đề).
  if (!opts.content) errors.push(...checkAntiRepeat(c.topics, c.lessonsV2));
  for (const s of c.stickers) {
    if (!itemIds.has(s.itemId)) errors.push(`sticker ${s.id}: item ${s.itemId} không tồn tại`);
    if (!lessonIds.has(s.lessonId)) errors.push(`sticker ${s.id}: lesson ${s.lessonId} không tồn tại`);
  }

  // File asset tồn tại
  const need = (kind: 'image' | 'audio' | 'video', ref: string | undefined, who: string) => {
    if (ref && !findAsset(kind, ref)) errors.push(`${who}: thiếu file ${kind} "${ref}"`);
  };
  for (const t of c.topics) need('image', t.icon, `topic ${t.id}`);
  for (const i of c.items) {
    need('image', i.image, `item ${i.id}`); need('image', i.scene, `item ${i.id}`);
    need('audio', i.sfx, `item ${i.id}`);
  }
  for (const s of c.stickers) need('image', s.image, `sticker ${s.id}`);
  for (const l of c.lessonsV2) {
    need('image', l.scene, `lesson ${l.id}`); need('audio', l.music, `lesson ${l.id}`);
    need('image', l.cover, `lesson ${l.id} cover`);
    l.games.forEach((g, i) => {
      if (g.gameType === 'sort-baskets')
        for (const b of (g.params as { baskets?: { icon?: string }[] }).baskets ?? []) need('image', b.icon, `lesson ${l.id} G${i + 1} giỏ`);
      if (g.gameType !== 'video') return;
      checkVideoGame((g.params as { src?: string }).src, `lesson ${l.id} G${i + 1}`, errors, warnings);
    });
  }
  for (const l of c.lessons) {
    need('image', l.scene, `lesson ${l.id}`); need('audio', l.music, `lesson ${l.id}`);
    if (l.gameType === 'video') {
      checkVideoGame((l.params as { src?: string }).src, `lesson ${l.id}`, errors, warnings);
    }
  }

  // Audio thoại + hash
  const cfg = loadVoiceConfig();
  const cache = loadVoiceCache();
  for (const n of collectVoiceNeeds(c)) {
    if (n.lang === 'vi' && looksLikeMissingDiacritics(n.text)) errors.push(`${n.source}: câu thoại có vẻ thiếu dấu: "${n.text}"`);
    if (!findAsset('audio', n.ref)) { errors.push(`${n.source}: chưa có audio ${n.ref}`); continue; }
    const entry = cache[n.ref];
    if (!entry || entry.hash !== voiceHash(n, effectiveVoiceConfig(n, cfg))) errors.push(`${n.source}: audio ${n.ref} cũ (text/giọng đã đổi) — chạy content:voice`);
    else if (entry.placeholder) warnings.push(`audio ${n.ref} là placeholder`);
  }

  const credits = `${process.cwd()}/assets/CREDITS.json`;
  if (fs.existsSync(credits)) {
    const log = JSON.parse(fs.readFileSync(credits, "utf8")) as Record<string, { placeholder?: boolean }>;
    const n = Object.values(log).filter((e) => e.placeholder).length;
    if (n) warnings.push(`${n} ảnh là placeholder — cần thay bằng ảnh thật trước khi cho bé dùng`);
  }

  if (!opts.content || opts.teacherCall) await checkTeacherCall(c.topics, opts.teacherCall ?? {}, errors, warnings);
  if (opts.checkQuality !== false) await checkQuality(c.items.flatMap((i) => [i.image, i.scene]).filter(Boolean) as string[], errors, warnings, alphaRefs);
  return { errors, warnings };
}

async function checkQuality(images: string[], errors: string[], warnings: string[], alphaRefs: ReadonlySet<string> = new Set()) {
  for (const ref of images) {
    const file = findAsset('image', ref);
    if (!file) continue;
    if (alphaRefs.has(ref) && !(await sharp(file).metadata()).hasAlpha) errors.push(`ảnh ${ref}: shadow-match/jigsaw cần ảnh RGBA (có kênh alpha)`);
    if (!file.endsWith('.webp')) { warnings.push(`ảnh ${ref} chưa tối ưu WebP`); continue; }
    const meta = await sharp(file).metadata();
    if (Math.max(meta.width ?? 0, meta.height ?? 0) < 1024) errors.push(`ảnh ${ref}: độ phân giải thấp (${meta.width}x${meta.height})`);
  }
}

if (require.main === module) {
  validate({ strictV2: process.argv.includes('--strict-v2') }).then(({ errors, warnings }) => {
    warnings.forEach((w) => console.warn('⚠', w));
    errors.forEach((e) => console.error('✗', e));
    console.log(errors.length ? `\ncontent:validate FAIL (${errors.length} lỗi)` : '\ncontent:validate OK');
    process.exit(errors.length ? 1 : 0);
  });
}
