/**
 * `npm run content:matrix`: sinh bảng "Ma trận 3 game của từng bài" từ content/ và ghi vào khối
 * `<!-- lesson-matrix:start -->` … `<!-- lesson-matrix:end -->` trong research.md (R18).
 * `--check`: không ghi, thoát mã 1 nếu khối lệch content.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadContent, ROOT } from '../lib/content';
import type { LessonV2 } from '../../src/core/content/schema';

export const START = '<!-- lesson-matrix:start -->';
export const END = '<!-- lesson-matrix:end -->';
export const RESEARCH = path.join(ROOT, 'specs', '001-learning-games-mvp', 'research.md');

type Step = LessonV2['games'][number];

export function stepCell(g: Step): string {
  const p = g.params as Record<string, unknown>;
  let s: string = g.gameType;
  const q: string[] = [];
  if (g.gameType === 'feed-mascot' && p.mode) q.push(`mode ${String(p.mode)}`);
  if (g.gameType === 'drag-match' && p.target) q.push(String(p.target));
  if (g.gameType === 'count' && p.to) q.push(`1→${String(p.to)}`);
  if (g.gameType === 'tap-to-hear' && p.layout === 'grid') q.push('grid');
  if (q.length) s += ` (${q.join(', ')})`;
  if (g.itemIds) s += `, step: ${g.itemIds.join(', ')}`;
  return s;
}

export function buildMatrix(): string {
  const c = loadContent();
  const byId = new Map(c.lessonsV2.map((l) => [l.id, l]));
  const rows = ['| Chủ đề | # | lessonId | kind | G1 | G2 | G3 | itemIds (step con ghi riêng) |', '|---|---|---|---|---|---|---|---|'];
  for (const t of [...c.topics].sort((a, b) => a.order - b.order)) {
    for (const id of t.lessons) {
      const l = byId.get(id);
      if (!l) throw new Error(`Bài "${id}" của chủ đề ${t.id} chưa ở dạng V2 (games[3])`);
      const n = l.kind === 'review' ? 'R' : String(l.order);
      rows.push(`| ${t.id} | ${n} | ${l.id} | ${l.kind} | ${l.games.map(stepCell).join(' | ')} | ${l.itemIds.join(', ')} |`);
    }
  }
  return rows.join('\n');
}

export function replaceBlock(doc: string, table: string): string {
  const a = doc.indexOf(START);
  const b = doc.indexOf(END);
  if (a < 0 || b < a) throw new Error(`research.md thiếu khối ${START} … ${END}`);
  return `${doc.slice(0, a + START.length)}\n${table}\n${doc.slice(b)}`;
}

function main() {
  const check = process.argv.includes('--check');
  const doc = fs.readFileSync(RESEARCH, 'utf-8');
  const eol = doc.includes('\r\n') ? '\r\n' : '\n';
  const norm = doc.replace(/\r\n/g, '\n');
  const next = replaceBlock(norm, buildMatrix());
  if (next === norm) {
    console.log('content:matrix OK (khối khớp content)');
    return;
  }
  if (check) {
    console.error('content:matrix --check: khối bảng trong research.md lệch content/. Chạy `npm run content:matrix`.');
    process.exit(1);
  }
  fs.writeFileSync(RESEARCH, next.replace(/\n/g, eol), 'utf-8');
  console.log('content:matrix: đã cập nhật research.md');
}

if (require.main === module) main();
