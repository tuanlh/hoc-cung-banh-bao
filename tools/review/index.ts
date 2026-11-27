import fs from 'node:fs';
import path from 'node:path';
import { ROOT, collectVoiceNeeds, findAsset, loadContent } from '../lib/content';

/** Sinh dist/review/index.html: phụ huynh xem ảnh + nghe audio để duyệt. */
const c = loadContent();
const out = path.join(ROOT, 'dist', 'review');
fs.mkdirSync(out, { recursive: true });
const rel = (p?: string) => (p ? 'file:///' + p.split(path.sep).join('/') : '');
const cards = c.items.map((i) => {
  const img = findAsset('image', i.image ?? ''), au = findAsset('audio', i.audioEn);
  return `<div class=c><h3>${i.en} <small>${i.vi}</small></h3>${img ? `<img src="${rel(img)}">` : '<p>(thiếu ảnh)</p>'}${au ? `<audio controls src="${rel(au)}"></audio>` : '<p>(thiếu audio)</p>'}</div>`;
}).join('');
const voices = collectVoiceNeeds(c).filter((n) => n.lang === 'vi').map((n) => {
  const au = findAsset('audio', n.ref);
  return `<li>${n.text} ${au ? `<audio controls src="${rel(au)}"></audio>` : '(thiếu)'}</li>`;
}).join('');
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset=utf-8><title>Duyệt nội dung</title><style>body{font-family:sans-serif}.c{display:inline-block;width:260px;margin:8px;vertical-align:top}img{width:100%}</style><h1>Từ vựng</h1>${cards}<h1>Thoại tiếng Việt</h1><ul>${voices}</ul>`);
console.log('content:review → dist/review/index.html');
