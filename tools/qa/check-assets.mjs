// T146 / R8: ảnh trong suốt (assets/images), không halo viền, có nội dung; tương thích poster dọc.
// Chạy độc lập: node tools/qa/check-assets.mjs [dir ...] [--warn-only] [--include-posters]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { walk, REPO } from './lib/catalog.mjs';

const BORDER = 2;
const HALO_ALPHA = 16;
const HALO_LIGHT = 225;
const MIN_SUBJECT_COVERAGE = 0.01;
const POSTER_ASPECT = 9 / 16;
const POSTER_ASPECT_TOL = 0.05;

/** Phân tích buffer RGBA thô -> danh sách lỗi (thuần, để test). */
export function analyzeRgba(data, width, height) {
  const errs = [];
  if (width <= 0 || height <= 0) return ['kích thước ảnh không hợp lệ'];
  const px = (x, y) => {
    const i = (y * width + x) * 4;
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
  };
  const corners = [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]];
  const bad = corners.filter(([x, y]) => px(x, y)[3] !== 0);
  if (bad.length) errs.push(`alpha góc != 0 (${bad.length}/4 góc)`);
  let halo = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x >= BORDER && x < width - BORDER && y >= BORDER && y < height - BORDER) {
        x = width - BORDER - 1; // nhảy qua phần giữa của hàng
        continue;
      }
      const [r, g, b, a] = px(x, y);
      if (a > HALO_ALPHA && r > HALO_LIGHT && g > HALO_LIGHT && b > HALO_LIGHT) halo++;
    }
  }
  if (halo) errs.push(`halo viền ${BORDER}px: ${halo} điểm sáng không trong suốt`);
  let subject = 0;
  const total = width * height;
  for (let i = 3; i < total * 4; i += 4) {
    if (data[i] > HALO_ALPHA) subject++;
  }
  const coverage = subject / total;
  if (coverage < MIN_SUBJECT_COVERAGE) {
    errs.push(`ảnh rỗng hoặc vùng đối tượng quá nhỏ (${(coverage * 100).toFixed(2)}% < ${(MIN_SUBJECT_COVERAGE * 100).toFixed(0)}%)`);
  }
  return errs;
}

/** Kiểm tra poster video dọc (đục, không cần kênh alpha). */
export async function checkPosterFile(file) {
  const meta = await sharp(fs.readFileSync(file)).metadata();
  const errs = [];
  if (meta.format !== 'webp') errs.push(`poster phải là WebP, hiện ${meta.format}`);
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (w < 360 || h < 640 || h <= w) errs.push(`poster ${w}x${h} phải là ảnh dọc >= 360x640`);
  else if (Math.abs(w / h - POSTER_ASPECT) > POSTER_ASPECT_TOL) {
    errs.push(`poster ${w}x${h} lệch tỉ lệ 9:16`);
  }
  return errs;
}

export async function checkFile(file) {
  const img = sharp(fs.readFileSync(file));
  const meta = await img.metadata();
  if (!meta.hasAlpha) return ['không có kênh alpha (ảnh không trong suốt)'];
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return analyzeRgba(data, info.width, info.height);
}

const isPosterDir = (dir) => /(?:^|[\\/])posters(?:[\\/]|$)/.test(dir);

export async function checkDir(dir) {
  const files = walk(dir, ['.png', '.webp']);
  const posterMode = isPosterDir(dir);
  const failures = [];
  for (const f of files) {
    try {
      const e = posterMode ? await checkPosterFile(f) : await checkFile(f);
      if (e.length) failures.push({ file: path.relative(REPO, f), errors: e });
    } catch (err) {
      failures.push({ file: path.relative(REPO, f), errors: [`không đọc được: ${err.message}`] });
    }
  }
  return { total: files.length, failures };
}

if (process.argv[1] && process.argv[1].endsWith('check-assets.mjs')) {
  const args = process.argv.slice(2);
  const warnOnly = args.includes('--warn-only');
  const includePosters = args.includes('--include-posters');
  const dirArgs = args.filter((a) => !a.startsWith('--'));
  const dirs = dirArgs.length
    ? dirArgs.map((d) => path.resolve(d))
    : [
        path.join(REPO, 'assets', 'images'),
        ...(includePosters ? [path.join(REPO, 'assets', 'video', 'teacher-call', 'posters')] : []),
      ];

  let total = 0;
  const failures = [];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      console.error(`Không có thư mục ${dir}`);
      process.exit(2);
    }
    const r = await checkDir(dir);
    total += r.total;
    failures.push(...r.failures);
  }
  for (const f of failures) console.error(`${f.file}: ${f.errors.join('; ')}`);
  console.log(`check-assets (R8): ${total} ảnh, ${failures.length} lỗi`);
  process.exit(failures.length && !warnOnly ? 1 : 0);
}
