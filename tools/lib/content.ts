import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  LearningItemSchema, LessonSchema, LessonSchemaV2, StickerSchema, TopicSchema, VoiceLineSchema,
  type LearningItem, type Lesson, type LessonV2, type Sticker, type Topic, type VoiceLine,
} from '../../src/core/content/schema';
import { detectFormat } from '../../src/core/content/lessonFormat';
import { itemPartRef, splitItemText } from '../../src/core/content/itemPrompt';

export const ROOT = path.resolve(__dirname, '..', '..');
export const CONTENT = path.join(ROOT, 'content');
export const ASSETS = path.join(ROOT, 'assets');

export const IMAGE_EXTS = ['.webp', '.png', '.jpg'];
export const AUDIO_EXTS = ['.m4a', '.mp3', '.wav'];
export const VIDEO_EXTS = ['.mp4'];

export interface RawContent {
  topics: Topic[];
  items: LearningItem[];
  /** Bài dạng cũ (validate-content hiện chỉ xử lý nhóm này tới T088). */
  lessons: Lesson[];
  /** Bài dạng V2 (có `games`). */
  lessonsV2: LessonV2[];
  stickers: Sticker[];
  sharedVoice: VoiceLine[];
  errors: string[];
}

function readJson(file: string): unknown {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function listJson(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? listJson(path.join(dir, d.name)) : d.name.endsWith('.json') ? [path.join(dir, d.name)] : [],
  );
}

function parseList<T>(file: string, schema: { safeParse(v: unknown): { success: boolean; data?: T; error?: { issues: { path: PropertyKey[]; message: string }[] } } }, errors: string[]): T[] {
  if (!fs.existsSync(file)) return [];
  const arr = readJson(file);
  if (!Array.isArray(arr)) { errors.push(`${file}: phải là mảng`); return []; }
  const out: T[] = [];
  arr.forEach((v, i) => {
    const r = schema.safeParse(v);
    if (r.success) out.push(r.data as T);
    else errors.push(`${path.relative(ROOT, file)}[${i}]: ${r.error!.issues.map((x) => `${x.path.join('.')} ${x.message}`).join('; ')}`);
  });
  return out;
}

export function loadContent(): RawContent {
  const errors: string[] = [];
  const topics = parseList<Topic>(path.join(CONTENT, 'topics.json'), TopicSchema, errors);
  const items = listJson(path.join(CONTENT, 'items')).flatMap((f) => parseList<LearningItem>(f, LearningItemSchema, errors));
  const stickers = parseList<Sticker>(path.join(CONTENT, 'stickers.json'), StickerSchema, errors);
  const sharedVoice = parseList<VoiceLine>(path.join(CONTENT, 'voice', 'vi.json'), VoiceLineSchema, errors);
  const lessons: Lesson[] = [];
  const lessonsV2: LessonV2[] = [];
  for (const f of listJson(path.join(CONTENT, 'lessons'))) {
    const raw = readJson(f);
    const r = detectFormat(raw) === 'v2' ? LessonSchemaV2.safeParse(raw) : LessonSchema.safeParse(raw);
    if (r.success) (detectFormat(raw) === 'v2' ? lessonsV2 : lessons).push(r.data as never);
    else errors.push(`${path.relative(ROOT, f)}: ${r.error.issues.map((x) => `${x.path.join('.')} ${x.message}`).join('; ')}`);
  }
  return { topics, items, lessons, lessonsV2, stickers, sharedVoice, errors };
}

/** Id/AudioRef cho câu thoại: ref có sẵn giữ nguyên; inline → sinh id ổn định. */
export function voiceRef(v: string | { vi: string }, genId: string): string {
  return typeof v === 'string' ? v : `vi/${genId}`;
}

export interface LetterSpec { letter: string; word?: string; ipa?: string }
export interface VoiceNeed { ref: string; lang: 'vi' | 'en'; text: string; source: string; rate?: number; parts?: (string | number)[]; letter?: LetterSpec }

/** Mọi câu thoại/audio-từ-vựng cần có file audio. */
/**
 * Phiên âm riêng theo ref, chỉ áp dụng cho lời tiếng Anh (content/voice/pronunciations.json).
 * string = thay text; object: `text`, hoặc `parts` (lời xen khoảng lặng ms), hoặc `letter` (+ `ipa` cho Azure: tên chữ cái đọc riêng, chậm và nhấn;
 * hoặc `word` cho Kokoro kiểu giáo viên "A … A as in apple … A", xem tools/tts-en/letters.py); `rate` (%, âm = chậm hơn).
 */
export type Pronunciation = string | { text?: string; parts?: (string | number)[]; letter?: string; word?: string; ipa?: string; rate?: number };
/** Dấu vân tay thuật toán đọc chữ cái: đổi tools/tts-en/letters.py (phoneme, độ dài đích…) là audio chữ cái tự sinh lại. */
function letterAlgoHash(): string {
  const f = path.resolve(__dirname, '..', 'tts-en', 'letters.py');
  const src = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : '';
  return crypto.createHash('sha1').update(src).digest('hex').slice(0, 8);
}
export function loadPronunciations(): Record<string, Pronunciation> {
  const f = path.join(CONTENT, 'voice', 'pronunciations.json');
  return fs.existsSync(f) ? (readJson(f) as Record<string, Pronunciation>) : {};
}

function applyPronunciation(n: VoiceNeed, p: Pronunciation | undefined): VoiceNeed {
  if (n.lang !== 'en' || p === undefined) return n;
  if (typeof p === 'string') return { ...n, text: p };
  const rate = p.rate !== undefined ? { rate: p.rate } : {};
  if (p.letter) {
    const letter: LetterSpec = { letter: p.letter, word: p.word ?? '', ...(p.ipa ? { ipa: p.ipa } : {}) };
    return { ...n, text: `letter:${p.letter}|${letter.word}|${p.ipa ?? ''}|${letterAlgoHash()}`, letter, ...rate };
  }
  const text = p.parts ? JSON.stringify(p.parts) : (p.text ?? n.text);
  return { ...n, text, ...(p.parts ? { parts: p.parts } : {}), ...rate };
}

export function collectVoiceNeeds(c: RawContent): VoiceNeed[] {
  const needs: VoiceNeed[] = [];
  const pron = loadPronunciations();
  for (const v of c.sharedVoice) needs.push({ ref: `${v.lang}/${v.id}`, lang: v.lang, text: v.text, source: 'voice/vi.json' });
  for (const t of c.topics) {
    if (typeof t.introVoice !== 'string') needs.push({ ref: `vi/topic-${t.id}-intro`, lang: 'vi', text: t.introVoice.vi, source: `topic ${t.id}` });
    needs.push({ ref: t.nameVoiceEn, lang: 'en', text: t.nameVoiceEn.split('/')[1].replace(/-/g, ' '), source: `topic ${t.id}` });
  }
  for (const it of c.items) {
    if (it.audioEn.startsWith('en/')) needs.push({ ref: it.audioEn, lang: 'en', text: it.en, source: `item ${it.id}` });
    // Đoạn "as in <từ>" của chữ cái: văn bản thật nằm trong pronunciations.json (mặc định rỗng sẽ bị validator bắt).
    if (it.audioEnPhrase?.startsWith('en/')) needs.push({ ref: it.audioEnPhrase, lang: 'en', text: `as in ${it.en}`, source: `item ${it.id}` });
  }
  for (const l of c.lessons) {
    for (const key of ['intro', 'prompt', 'outro'] as const) {
      const v = l.script[key];
      if (v && typeof v !== 'string') needs.push({ ref: `vi/lesson-${l.id}-${key}`, lang: 'vi', text: v.vi, source: `lesson ${l.id}` });
    }
    for (const [k, v] of Object.entries(l.script.hints ?? {})) {
      if (typeof v !== 'string') needs.push({ ref: `vi/lesson-${l.id}-hint-${k}`, lang: 'vi', text: v.vi, source: `lesson ${l.id}` });
    }
  }
  for (const l of c.lessonsV2) {
    for (const key of ['intro', 'outro'] as const) {
      const v = l.script[key];
      if (v && typeof v !== 'string') needs.push({ ref: `vi/lesson-${l.id}-${key}`, lang: 'vi', text: v.vi, source: `lesson ${l.id}` });
    }
    for (const [k, v] of Object.entries(l.script.hints ?? {})) {
      if (typeof v !== 'string') needs.push({ ref: `vi/lesson-${l.id}-hint-${k}`, lang: 'vi', text: v.vi, source: `lesson ${l.id}` });
    }
    l.games.forEach((g, n) => {
      const v = g.script?.intro;
      if (v && typeof v !== 'string') needs.push({ ref: `vi/lesson-${l.id}-g${n + 1}-intro`, lang: 'vi', text: v.vi, source: `lesson ${l.id} game ${n + 1}` });
    });
  }
  // Câu VI có {item}: bỏ ref gốc, thay bằng clip `-a` (trước) / `-b` (sau); rỗng thì bỏ clip đó.
  const expanded = needs.flatMap((n): VoiceNeed[] => {
    const parts = n.lang === 'vi' ? splitItemText(n.text) : null;
    if (!parts) return [n];
    return (['a', 'b'] as const).flatMap((p) => (parts[p] ? [{ ...n, ref: itemPartRef(n.ref, p), text: parts[p] as string }] : []));
  });
  const seen = new Map<string, VoiceNeed>();
  for (const n of expanded) if (!seen.has(n.ref)) seen.set(n.ref, applyPronunciation(n, pron[n.ref]));
  return [...seen.values()];
}

export interface VoiceConfig {
  provider: string; vi: { voice: string; rate?: number }; en: { voice: string; rate?: number };
  /** Ghi đè provider/giọng riêng cho audio đọc chữ cái (text bắt đầu bằng "letter:"); mặc định dùng cấu hình chung. */
  letters?: { provider: string; voice: string; rate?: number };
}
/** Cấu hình hiệu lực cho 1 lời: chữ cái có thể dùng provider/giọng khác với phần còn lại. */
export function effectiveVoiceConfig(n: { text: string; letter?: unknown }, cfg: VoiceConfig): VoiceConfig {
  return n.letter && cfg.letters ? { ...cfg, provider: cfg.letters.provider, en: { voice: cfg.letters.voice, rate: cfg.letters.rate } } : cfg;
}
export function loadVoiceConfig(): VoiceConfig {
  const f = path.join(CONTENT, 'voice', 'voice-config.json');
  return fs.existsSync(f)
    ? (readJson(f) as VoiceConfig)
    : { provider: 'placeholder', vi: { voice: 'vi-VN-HoaiMyNeural', rate: -10 }, en: { voice: 'en-US-JennyNeural', rate: -15 } };
}

export function voiceHash(n: { lang: string; text: string; rate?: number }, cfg: VoiceConfig): string {
  const v = n.lang === 'vi' ? cfg.vi : cfg.en;
  return crypto.createHash('sha1').update(`${cfg.provider}|${v.voice}|${v.rate ?? 0}|${n.text}${n.rate !== undefined ? `|r${n.rate}` : ''}`).digest('hex').slice(0, 16);
}

export const VOICE_CACHE = path.join(CONTENT, 'voice', '.voice-cache.json');
export function loadVoiceCache(): Record<string, { hash: string; placeholder?: boolean }> {
  return fs.existsSync(VOICE_CACHE) ? (readJson(VOICE_CACHE) as never) : {};
}

/** Tìm file asset thật theo ref ("animals/dog" → assets/images/animals/dog.webp). */
export function findAsset(kind: 'image' | 'audio' | 'video', ref: string): string | undefined {
  const base = kind === 'image' ? path.join(ASSETS, 'images') : kind === 'video' ? path.join(ASSETS, 'video') : path.join(ASSETS, 'audio');
  const exts = kind === 'image' ? IMAGE_EXTS : kind === 'video' ? VIDEO_EXTS : AUDIO_EXTS;
  for (const e of exts) {
    const p = path.join(base, ref + e);
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

/** Bài V2: chuẩn hoá VoiceRef (lesson script + intro từng step). Id step: `lesson-<id>-g<n>-intro`. */
export function resolveLessonV2(l: LessonV2) {
  const fix = (v: string | { vi: string }, key: string) => voiceRef(v, `lesson-${l.id}-${key}`);
  return {
    ...l,
    script: {
      ...(l.script.intro !== undefined ? { intro: fix(l.script.intro, 'intro') } : {}),
      ...(l.script.outro !== undefined ? { outro: fix(l.script.outro, 'outro') } : {}),
      hints: l.script.hints
        ? Object.fromEntries(Object.entries(l.script.hints).map(([k, v]) => [k, fix(v, `hint-${k}`)]))
        : undefined,
    },
    games: l.games.map((g, n) => ({
      ...g,
      script: g.script?.intro === undefined ? undefined : { intro: fix(g.script.intro, `g${n + 1}-intro`) },
    })),
  };
}

export function resolveLessonScript(l: Lesson): Lesson {
  const fix = (v: string | { vi: string } | undefined, key: string) => (v === undefined ? undefined : voiceRef(v, `lesson-${l.id}-${key}`));
  return {
    ...l,
    script: {
      intro: fix(l.script.intro, 'intro')!,
      prompt: fix(l.script.prompt, 'prompt'),
      ...(l.script.outro !== undefined ? { outro: fix(l.script.outro, 'outro') } : {}),
      hints: l.script.hints
        ? Object.fromEntries(Object.entries(l.script.hints).map(([k, v]) => [k, fix(v, `hint-${k}`)!]))
        : undefined,
    },
  };
}

export interface ImageNeed { ref: string; label: string; style: 'realistic-soft' | 'cute-cartoon'; prompt: string; kind: 'item' | 'icon' | 'sticker' | 'scene' }

/** Mọi ảnh mà nội dung tham chiếu (để sinh/duyệt). */
export function collectImageNeeds(c: RawContent): ImageNeed[] {
  const out = new Map<string, ImageNeed>();
  const add = (n: ImageNeed) => { if (!out.has(n.ref)) out.set(n.ref, n); };
  // Mục chữ cái dùng lại ảnh của từ khác: xử lý sau cùng để prompt lấy theo mục từ gốc, không theo chữ cái.
  for (const i of [...c.items].sort((a, b) => Number(a.kind === 'letter') - Number(b.kind === 'letter'))) {
    for (const ref of [i.image, i.scene]) if (ref) add({ ref, label: i.kind === 'letter' ? i.letter! : i.en, style: i.style, prompt: i.en, kind: 'item' });
  }
  for (const t of c.topics) add({ ref: t.icon, label: t.id, style: 'cute-cartoon', prompt: `${t.id.replace(/-/g, ' ')} topic icon`, kind: 'icon' });
  for (const s of c.stickers) {
    const item = c.items.find((i) => i.id === s.itemId);
    add({ ref: s.image, label: item?.en ?? s.id, style: 'cute-cartoon', prompt: `sticker of ${item?.en ?? s.id}`, kind: 'sticker' });
  }
  for (const l of [...c.lessons, ...c.lessonsV2]) if (l.scene) add({ ref: l.scene, label: l.id, style: 'cute-cartoon', prompt: `${l.id} background scene`, kind: 'scene' });
  return [...out.values()];
}
