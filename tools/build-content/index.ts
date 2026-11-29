import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONTENT as CONTENT_DIR, collectVoiceNeeds, findAsset, loadContent, resolveLessonScript, resolveLessonV2, voiceRef } from '../lib/content';
import { normalizeLesson } from '../../src/core/content/lessonFormat';
import type { AnyLessonData } from '../../src/core/content/types';

const OUT = path.join(ROOT, 'src', 'core', 'content', 'generated');
const HEADER = '// AUTO-GENERATED bởi `npm run content:build` — không sửa tay.\n/* eslint-disable */\n';

export type TeacherCallMode = 'stub' | 'full';

/** Cờ TEACHER_CALL_ASSETS: rỗng → stub (mặc định); giá trị lạ → lỗi. */
export function resolveTeacherCallMode(v: string | undefined = process.env.TEACHER_CALL_ASSETS): TeacherCallMode {
  if (v === undefined || v === '' || v === 'stub') return 'stub';
  if (v === 'full') return 'full';
  throw new Error(`TEACHER_CALL_ASSETS="${v}" không hợp lệ (chỉ stub|full)`);
}

/**
 * Sinh nội dung teacherCallAssets.generated.ts: manifest nhúng sẵn + map require() tĩnh tới đúng file của cờ
 * (Metro không require động; bản stub không kéo video full vào bundle). `exists(rel)` kiểm file theo đường dẫn tương đối `assets/video/`.
 */
export function renderTeacherCallAssets(
  manifest: { calls?: Record<string, { videoFile: string; stubFile: string; poster: string }> },
  mode: TeacherCallMode,
  exists: (relFromVideoDir: string) => boolean,
  relPath: (relFromVideoDir: string) => string,
): string {
  const calls = manifest.calls ?? {};
  const videos: string[] = [], posters: string[] = [];
  for (const id of Object.keys(calls).sort()) {
    const c = calls[id];
    const v = `${mode === 'full' ? c.videoFile : c.stubFile}.mp4`;
    const p = `${c.poster}.webp`;
    if (exists(v)) videos.push(`  ${JSON.stringify(id)}: require(${JSON.stringify(relPath(v))}),`);
    if (exists(p)) posters.push(`  ${JSON.stringify(id)}: require(${JSON.stringify(relPath(p))}),`);
  }
  return `${HEADER}export const teacherCallAssetMode: 'stub' | 'full' = ${JSON.stringify(mode)};\n` +
    `export const teacherCallManifest: unknown = ${JSON.stringify(manifest, null, 2)};\n` +
    `export const teacherCallVideos: Record<string, number> = {\n${videos.join('\n')}\n};\n` +
    `export const teacherCallPosters: Record<string, number> = {\n${posters.join('\n')}\n};\n`;
}

export const UI_IMAGE_REFS = ['ui/trophy', 'ui/review-chest', 'ui/card-back'];

/** Ảnh khai trong tham số game (vd hình đại diện giỏ của sort-baskets) cũng phải nằm trong gói. */
export function paramImageRefs(lessons: { games: { gameType: string; params?: unknown }[] }[]): string[] {
  return lessons.flatMap((l) =>
    l.games.flatMap((g) => {
      const p = (g.params ?? {}) as { baskets?: { icon: string }[]; cargo?: string };
      return [...(p.baskets ?? []).map((b) => b.icon), ...(p.cargo ? [p.cargo] : [])];
    }),
  );
}

export function build(): { assets: number } {
  const c = loadContent();
  if (c.errors.length) throw new Error('Schema lỗi:\n' + c.errors.join('\n'));
  fs.mkdirSync(OUT, { recursive: true });

  const topics = c.topics
    .map((t) => ({ ...t, introVoice: voiceRef(t.introVoice, `topic-${t.id}-intro`) }))
    .sort((a, b) => a.order - b.order);
  const lessons = [
    ...c.lessons.map((l) => normalizeLesson(resolveLessonScript(l) as unknown as AnyLessonData)),
    ...c.lessonsV2.map((l) => normalizeLesson(resolveLessonV2(l) as unknown as AnyLessonData)),
  ];
  const data = { topics, items: c.items, lessons, stickers: c.stickers, voiceLines: c.sharedVoice };
  fs.writeFileSync(
    path.join(OUT, 'content.generated.ts'),
    `${HEADER}import type { GeneratedContent } from '../types';\nexport const content: GeneratedContent = ${JSON.stringify(data, null, 2)} as unknown as GeneratedContent;\n`,
  );

  const images = new Set<string>(), audio = new Set<string>(), video = new Set<string>();
  for (const t of c.topics) images.add(t.icon);
  for (const i of c.items) { if (i.image) images.add(i.image); if (i.scene) images.add(i.scene); if (i.sfx) audio.add(i.sfx); }
  for (const s of c.stickers) images.add(s.image);
  // Ảnh giao diện dùng thẳng trong code (không nằm trong manifest nội dung).
  for (const ref of UI_IMAGE_REFS) images.add(ref);
  for (const l of [...c.lessons, ...c.lessonsV2]) {
    if (l.scene) images.add(l.scene);
    if (l.music) audio.add(l.music);
  }
  for (const l of c.lessonsV2) if (l.cover) images.add(l.cover);
  for (const l of c.lessons) if (l.gameType === 'video') video.add((l.params as { src: string }).src);
  for (const l of c.lessonsV2) for (const g of l.games) if (g.gameType === 'video') video.add((g.params as { src: string }).src);
  for (const ref of paramImageRefs(c.lessonsV2)) images.add(ref);
  for (const n of collectVoiceNeeds(c)) audio.add(n.ref);
  for (const dir of ["sfx", "music"]) {
    const d = path.join(ROOT, "assets", "audio", dir);
    if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) audio.add(`${dir}/${f.replace(/\.[^.]+$/, "")}`);
  }

  const rel = (p: string) => path.relative(OUT, p).split(path.sep).join('/');
  const lines = (m: Set<string>, kind: 'image' | 'audio' | 'video') =>
    [...m].sort().flatMap((ref) => {
      const f = kind === 'video' ? findVideo(ref) : findAsset(kind, ref);
      return f ? [`  ${JSON.stringify(ref)}: require(${JSON.stringify(rel(f))}),`] : [];
    });
  const map =
    `${HEADER}export const images: Record<string, number> = {\n${lines(images, 'image').join('\n')}\n};\n` +
    `export const audio: Record<string, number> = {\n${lines(audio, 'audio').join('\n')}\n};\n` +
    `export const video: Record<string, number> = {\n${lines(video, 'video').join('\n')}\n};\n`;
  fs.writeFileSync(path.join(OUT, 'assetMap.generated.ts'), map);

  const mf = path.join(CONTENT_DIR, 'teacher-call', 'manifest.json');
  const manifest = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : { schemaVersion: 1, calls: {} };
  const videoDir = path.join(ROOT, 'assets', 'video');
  fs.writeFileSync(
    path.join(OUT, 'teacherCallAssets.generated.ts'),
    renderTeacherCallAssets(manifest, resolveTeacherCallMode(), (r) => fs.existsSync(path.join(videoDir, r)), (r) => rel(path.join(videoDir, r))),
  );
  return { assets: images.size + audio.size + video.size };
}

function findVideo(ref: string): string | undefined {
  const p = path.join(ROOT, 'assets', 'video', ref + '.mp4');
  return fs.existsSync(p) ? p : undefined;
}

if (require.main === module) {
  const r = build();
  console.log(`content:build OK (${r.assets} asset)`);
}
