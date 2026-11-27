// Contact sheet bằng sharp: tối đa 12 ảnh/tấm (lưới 4x3), có nhãn tên file. Dùng: node tools/qa/sheet.mjs <outDir> <png...>
// Mặc định PNG 480px/ảnh (cho agent chấm R16). opts {format:'jpeg', quality, thumbW, cols} cho bản nén (QA-FINAL: final-collect.mjs).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

export const MAX_PER_SHEET = 12;
const COLS = 4;
const THUMB_W = 480;
const LABEL_H = 28;

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * Trả danh sách file sheet đã ghi (sheet-01.png... hoặc .jpg khi format='jpeg').
 * opts: { format: 'png'|'jpeg' (mặc định png), quality (jpeg, mặc định 70), thumbW (mặc định 480), cols (mặc định 4), labels: string[] (nhãn thay tên file) }.
 */
export async function makeSheets(files, outDir, prefix = 'sheet', opts = {}) {
  const thumbW = opts.thumbW ?? THUMB_W;
  const cols = opts.cols ?? COLS;
  const jpeg = opts.format === 'jpeg';
  fs.mkdirSync(outDir, { recursive: true });
  const written = [];
  for (let s = 0; s * MAX_PER_SHEET < files.length; s++) {
    const group = files.slice(s * MAX_PER_SHEET, (s + 1) * MAX_PER_SHEET);
    const thumbs = await Promise.all(
      group.map(async (f, gi) => {
        const buf = await sharp(f).resize({ width: thumbW }).flatten({ background: '#ffffff' }).png().toBuffer();
        const meta = await sharp(buf).metadata();
        return { f, buf, h: meta.height, label: opts.labels?.[s * MAX_PER_SHEET + gi] };
      }),
    );
    const cellH = Math.max(...thumbs.map((t) => t.h)) + LABEL_H;
    const rows = Math.ceil(thumbs.length / cols);
    const comps = [];
    thumbs.forEach((t, i) => {
      const left = (i % cols) * thumbW;
      const top = Math.floor(i / cols) * cellH;
      const label = esc((t.label ?? path.parse(t.f).name).slice(0, 60));
      comps.push({ input: t.buf, left, top: top + LABEL_H });
      comps.push({
        input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${thumbW}" height="${LABEL_H}"><rect width="100%" height="100%" fill="#222"/><text x="6" y="19" font-size="${thumbW < 300 ? 11 : 14}" fill="#fff" font-family="sans-serif">${label}</text></svg>`),
        left,
        top,
      });
    });
    const out = path.join(outDir, `${prefix}-${String(s + 1).padStart(2, '0')}.${jpeg ? 'jpg' : 'png'}`);
    const img = sharp({ create: { width: cols * thumbW, height: rows * cellH, channels: 3, background: '#888' } }).composite(comps);
    await (jpeg ? img.jpeg({ quality: opts.quality ?? 70, mozjpeg: true }) : img.png({ compressionLevel: 9 })).toFile(out);
    written.push(out);
  }
  return written;
}

if (process.argv[1] && process.argv[1].endsWith('sheet.mjs')) {
  const [outDir, ...files] = process.argv.slice(2);
  if (!outDir || !files.length) {
    console.error('Dùng: node tools/qa/sheet.mjs <outDir> <png...>');
    process.exit(2);
  }
  console.log((await makeSheets(files, outDir)).join('\n'));
}
