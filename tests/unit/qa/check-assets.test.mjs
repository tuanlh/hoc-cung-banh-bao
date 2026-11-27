// Unit test cho tools/qa/check-assets.mjs (R8: alpha góc, halo viền, vùng đối tượng, mascot + poster).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { analyzeRgba, checkDir, checkFile, checkPosterFile } from '../../../tools/qa/check-assets.mjs';

function makeRgba(w, h, fill = [0, 0, 0, 0]) {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(fill, i * 4);
  return data;
}

function paintBox(data, w, x0, y0, x1, y1, rgba) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      data.set(rgba, (y * w + x) * 4);
    }
  }
}

test('analyzeRgba: ảnh sạch có đối tượng ở giữa -> 0 lỗi', () => {
  const data = makeRgba(20, 20);
  paintBox(data, 20, 4, 4, 16, 16, [220, 80, 60, 255]);
  assert.deepEqual(analyzeRgba(data, 20, 20), []);
});

test('analyzeRgba: alpha góc != 0 -> báo lỗi góc', () => {
  const data = makeRgba(20, 20);
  paintBox(data, 20, 4, 4, 16, 16, [100, 120, 140, 255]);
  data.set([10, 10, 10, 255], 0);
  const errs = analyzeRgba(data, 20, 20);
  assert.ok(errs.some((e) => /alpha góc != 0 \(1\/4 góc\)/.test(e)));
});

test('analyzeRgba: halo sáng trên viền 2px -> báo lỗi halo', () => {
  const data = makeRgba(20, 20);
  paintBox(data, 20, 4, 4, 16, 16, [100, 120, 140, 255]);
  data.set([240, 240, 240, 64], (1 * 20 + 10) * 4);
  const errs = analyzeRgba(data, 20, 20);
  assert.ok(errs.some((e) => /halo viền 2px: 1 điểm sáng/.test(e)));
});

test('analyzeRgba: ảnh rỗng hoàn toàn -> báo lỗi vùng đối tượng quá nhỏ', () => {
  const data = makeRgba(20, 20);
  const errs = analyzeRgba(data, 20, 20);
  assert.ok(errs.some((e) => /ảnh rỗng hoặc vùng đối tượng quá nhỏ/.test(e)));
});

test('checkFile & checkPosterFile & checkDir: phân biệt RGBA và thư mục posters', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-assets-'));
  try {
    const imgDir = path.join(tmp, 'images');
    const posterDir = path.join(tmp, 'posters');
    fs.mkdirSync(imgDir, { recursive: true });
    fs.mkdirSync(posterDir, { recursive: true });

    const rgba = makeRgba(32, 32);
    paintBox(rgba, 32, 6, 6, 26, 26, [200, 60, 40, 255]);
    const okWebp = path.join(imgDir, 'ok.webp');
    await sharp(rgba, { raw: { width: 32, height: 32, channels: 4 } }).webp({ lossless: true }).toFile(okWebp);
    assert.deepEqual(await checkFile(okWebp), []);

    const opaque = Buffer.alloc(528 * 960 * 3, 255);
    const posterWebp = path.join(posterDir, 'hello.webp');
    await sharp(opaque, { raw: { width: 528, height: 960, channels: 3 } }).webp().toFile(posterWebp);
    assert.deepEqual(await checkPosterFile(posterWebp), []);
    assert.ok((await checkFile(posterWebp)).some((e) => /không có kênh alpha/.test(e)));

    const rImg = await checkDir(imgDir);
    assert.equal(rImg.total, 1);
    assert.equal(rImg.failures.length, 0);

    const rPost = await checkDir(posterDir);
    assert.equal(rPost.total, 1);
    assert.equal(rPost.failures.length, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});
