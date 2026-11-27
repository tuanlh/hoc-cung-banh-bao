// T147: kiểm định tự động giọng đọc (assets/audio/vi|en): định dạng, độ dài/âm tiết, im lặng đầu/cuối,
// loudness (ffmpeg ebur128), CER (faster-whisper qua tools/qa/asr.py); ghép review.mp3 cho phụ huynh nghe (H2).
//
//   node tools/qa/check-voice.mjs [--lang vi|en|all] [--limit N] [--no-asr] [--out .qa-out/voice]
//                                 [--seed 147] [--random 20] [--max-flagged 60] [--vi-model small] [--en-model small.en]
//
// Ra: <out>/report.md, <out>/summary.json, <out>/review.mp3 (clip bị cờ + N clip ngẫu nhiên seed cố định),
//     <out>/asr-cache.json (cache ASR theo hash file). Không kiểm sfx/music.
// Mã thoát: 0 luôn (đây là báo cáo tham khảo; người nghe thật là việc H2), 2 nếu thiếu công cụ.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  THRESHOLDS, countSyllables, cer, classifyDuration, speechDuration, classifySilence, classifyLoudness, classifyCer,
  parseEbur128, parseSilence, expectedSpeech, sampleSeeded,
} from './lib/voicecheck.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const AUDIO_EXTS = ['.m4a', '.mp3', '.wav'];
const PY = path.join(ROOT, 'tools', 'tts-local', '.venv', 'Scripts', 'python.exe');

function parseArgs(argv) {
  const o = { lang: 'all', limit: 0, asr: true, out: path.join('.qa-out', 'voice'), seed: 147, random: 20, maxFlagged: 60, viModel: 'small', enModel: 'small.en' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--lang') o.lang = next();
    else if (a === '--limit') o.limit = Number(next());
    else if (a === '--no-asr') o.asr = false;
    else if (a === '--out') o.out = next();
    else if (a === '--seed') o.seed = Number(next());
    else if (a === '--random') o.random = Number(next());
    else if (a === '--max-flagged') o.maxFlagged = Number(next());
    else if (a === '--vi-model') o.viModel = next();
    else if (a === '--en-model') o.enModel = next();
    else throw new Error(`Tham số lạ: ${a}`);
  }
  if (!['vi', 'en', 'all'].includes(o.lang)) throw new Error('--lang phải là vi|en|all');
  return o;
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 120_000, killSignal: 'SIGKILL', ...opts });
  return { code: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', error: r.error };
}

function need(cmd, args) {
  const r = run(cmd, args);
  if (r.error || r.code !== 0) { console.error(`Thiếu công cụ: ${cmd}`); process.exit(2); }
}

function loadNeeds() {
  const r = run('npx', ['tsx', path.join('tools', 'qa', 'voice-needs-dump.ts')], { cwd: ROOT, shell: true });
  if (r.code !== 0) throw new Error(`voice-needs-dump lỗi: ${r.stderr.slice(-500)}`);
  return JSON.parse(r.stdout);
}

function listClips(lang) {
  const dir = path.join(ROOT, 'assets', 'audio', lang);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => AUDIO_EXTS.includes(path.extname(f))).sort()
    .map((f) => ({ ref: `${lang}/${path.basename(f, path.extname(f))}`, lang, file: path.join(dir, f) }));
}

function probe(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,sample_rate,channels:format=duration', '-of', 'json', file]);
  try {
    const j = JSON.parse(r.stdout);
    const s = (j.streams ?? [])[0];
    return { codec: s?.codec_name, sampleRate: Number(s?.sample_rate), channels: s?.channels, duration: Number(j.format?.duration), err: r.code !== 0 ? r.stderr.trim() : null };
  } catch { return { err: r.stderr.trim() || 'ffprobe lỗi' }; }
}

function analyze(file, duration) {
  const l = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const loud = parseEbur128(l.stderr);
  const s = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'silencedetect=noise=-40dB:d=0.05', '-f', 'null', '-']);
  return { loud, silence: parseSilence(s.stderr, duration) };
}

function checkFormat(p) {
  const issues = [];
  if (p.err) return ['không giải mã được: ' + p.err.split('\n')[0]];
  if (!['aac', 'mp3'].includes(p.codec) && !String(p.codec).startsWith('pcm')) issues.push(`codec lạ: ${p.codec}`);
  if (!(p.sampleRate >= 16000)) issues.push(`sample rate thấp: ${p.sampleRate}`);
  if (p.channels !== 1 && p.channels !== 2) issues.push(`số kênh: ${p.channels}`);
  if (!(p.duration >= THRESHOLDS.minDurationSec)) issues.push(`quá ngắn: ${p.duration}s`);
  return issues;
}

function fmt(n, d = 2) { return n == null || !Number.isFinite(n) ? 'n/a' : n.toFixed(d); }

function buildReview(items, outDir) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'voice-review-'));
  const sil = path.join(tmp, 'sil.wav');
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '0.5', sil]);
  const lines = [];
  items.forEach((it, i) => {
    const wav = path.join(tmp, `c${i}.wav`);
    const r = run('ffmpeg', ['-y', '-v', 'error', '-i', it.file, '-ar', '24000', '-ac', '1', wav]);
    if (r.code === 0) { lines.push(`file '${wav.replace(/\\/g, '/')}'`, `file '${sil.replace(/\\/g, '/')}'`); }
  });
  const list = path.join(tmp, 'list.txt');
  fs.writeFileSync(list, lines.join('\n'));
  const mp3 = path.join(outDir, 'review.mp3');
  const r = run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'libmp3lame', '-q:a', '4', mp3]);
  fs.rmSync(tmp, { recursive: true, force: true });
  return r.code === 0 ? mp3 : null;
}

async function main() {
  const t0 = Date.now();
  const o = parseArgs(process.argv.slice(2));
  need('ffmpeg', ['-version']); need('ffprobe', ['-version']);
  const outDir = path.resolve(ROOT, o.out);
  fs.mkdirSync(outDir, { recursive: true });

  const needs = new Map(loadNeeds().map((n) => [n.ref, n]));
  const langs = o.lang === 'all' ? ['vi', 'en'] : [o.lang];
  let clips = langs.flatMap(listClips);
  if (o.limit > 0) clips = clips.slice(0, o.limit);
  const onDisk = new Set(clips.map((c) => c.ref));
  const missing = o.limit > 0 ? [] : [...needs.values()].filter((n) => langs.includes(n.lang) && !onDisk.has(n.ref)).map((n) => n.ref);
  console.log(`Kiểm ${clips.length} clip (${langs.join('+')}), thiếu file: ${missing.length}`);

  const results = clips.map((c, i) => {
    process.stdout.write(`\r[${i + 1}/${clips.length}] ${c.ref}            `);
    const n = needs.get(c.ref) ?? null;
    const p = probe(c.file);
    const fmtIssues = checkFormat(p);
    const r = { ref: c.ref, lang: c.lang, file: c.file, text: n?.text ?? null, expected: n ? expectedSpeech(n) : null, isLetter: !!n?.letter, orphan: !n, flags: [], checks: {} };
    r.duration = p.duration ?? null;
    r.checks.format = fmtIssues.length ? 'fail' : 'pass';
    if (fmtIssues.length) r.flags.push({ k: 'format', msg: fmtIssues.join('; ') });
    if (p.err) return r;
    // Độ dài/âm tiết: bỏ qua chữ cái (cố ý đọc chậm kiểu giáo viên) và clip không có văn bản
    const syl = r.expected ? countSyllables(r.expected, c.lang) : 0;
    r.syllables = syl;
    const a = analyze(c.file, p.duration);
    r.leadMs = a.silence.leadMs; r.trailMs = a.silence.trailMs;
    // Đo trên thời lượng giọng thực (trừ im lặng đầu/đuôi; im lặng đã kiểm riêng ở tiêu chí im lặng).
    const speechSec = speechDuration(p.duration, a.silence.leadMs, a.silence.trailMs);
    r.speechDuration = speechSec;
    const d = classifyDuration(speechSec, syl);
    r.secPerSyl = d.secPerSyl;
    r.checks.duration = d.status === 'na' ? 'na' : d.status === 'pass' ? 'pass' : 'fail';
    if (d.status === 'short' || d.status === 'long') r.flags.push({ k: 'duration', msg: `${fmt(d.secPerSyl)} s/âm tiết (${d.status === 'short' ? 'nhanh' : 'chậm'}; ${syl} âm tiết, giọng ${fmt(speechSec)} s / tổng ${fmt(p.duration)} s)` });
    const s = classifySilence(a.silence.leadMs, a.silence.trailMs);
    r.checks.silence = s.status;
    if (s.status === 'fail') r.flags.push({ k: 'silence', msg: `im lặng đầu ${a.silence.leadMs} ms, cuối ${a.silence.trailMs} ms` });
    r.lufs = a.loud.lufs; r.truePeak = a.loud.truePeak;
    const l = classifyLoudness(a.loud.lufs, a.loud.truePeak);
    r.checks.loudness = l.status;
    if (l.status === 'fail') r.flags.push({ k: 'loudness', msg: `${fmt(a.loud.lufs, 1)} LUFS${l.lufsOk ? '' : ' (lệch)'} / true peak ${fmt(a.loud.truePeak, 1)} dBTP${l.peakOk ? '' : ' (vượt)'}` });
    return r;
  });
  process.stdout.write('\n');
  const byRef = new Map(results.map((r) => [r.ref, r]));

  // ASR
  let asrNote = 'bỏ qua (--no-asr)';
  if (o.asr) {
    if (!fs.existsSync(PY)) { console.error(`Thiếu ${PY} (venv tts-local)`); process.exit(2); }
    const todo = results.filter((r) => !r.isLetter && r.expected && r.checks.format === 'pass');
    const listFile = path.join(outDir, 'asr-input.json');
    fs.writeFileSync(listFile, JSON.stringify(todo.map((r) => ({ id: r.ref, path: r.file, lang: r.lang }))));
    console.log(`ASR ${todo.length} clip (cache: ${path.join(o.out, 'asr-cache.json')})...`);
    const a = spawnSync(PY, ['-I', path.join(ROOT, 'tools', 'qa', 'asr.py'), listFile, '--cache', path.join(outDir, 'asr-cache.json'), '--vi-model', o.viModel, '--en-model', o.enModel],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'], timeout: Number(process.env.QA_ASR_TIMEOUT_MIN || 90) * 60_000, killSignal: 'SIGKILL' });
    if (a.status !== 0) { asrNote = `lỗi asr.py (mã ${a.status})`; console.error(asrNote); }
    else {
      const out = JSON.parse(a.stdout);
      let cached = 0;
      for (const x of out) {
        const r = byRef.get(x.id);
        if (x.cached) cached++;
        if (x.text == null) { r.checks.cer = 'na'; r.asrError = x.error; console.error('ASR lỗi', x.id, x.error); continue; }
        r.asr = x.text;
        r.cer = cer(r.expected, x.text);
        r.checks.cer = classifyCer(r.cer);
        if (r.checks.cer === 'fail') r.flags.push({ k: 'cer', msg: `CER ${(r.cer * 100).toFixed(0)}% — kỳ vọng "${r.expected}" / ASR "${x.text}"` });
      }
      asrNote = `${out.length} clip (${cached} từ cache), mô hình vi=${o.viModel}, en=${o.enModel}`;
    }
  }
  for (const r of results) { r.checks.cer ??= 'na'; r.checks.duration ??= 'na'; r.checks.silence ??= 'na'; r.checks.loudness ??= 'na'; }

  // Thống kê
  const crit = ['format', 'duration', 'silence', 'loudness', 'cer'];
  const stats = Object.fromEntries(crit.map((k) => [k, { pass: 0, fail: 0, na: 0 }]));
  for (const r of results) for (const k of crit) stats[k][r.checks[k]]++;
  const flagged = results.filter((r) => r.flags.length);
  const missingEntries = missing.map((ref) => ({ ref, reason: 'thiếu file audio' }));

  // review.mp3: clip cờ (nhiều cờ trước, tối đa maxFlagged) + N ngẫu nhiên seed cố định từ clip không cờ
  const flaggedSorted = flagged.slice().sort((a, b) => b.flags.length - a.flags.length || a.ref.localeCompare(b.ref));
  const flaggedPick = flaggedSorted.slice(0, o.maxFlagged);
  const rest = results.filter((r) => !r.flags.length);
  const randomPick = sampleSeeded(rest, o.random, o.seed);
  const reviewItems = [...flaggedPick.map((r) => ({ r, why: 'cờ: ' + r.flags.map((f) => f.k).join(',') })), ...randomPick.map((r) => ({ r, why: `ngẫu nhiên (seed ${o.seed})` }))]
    .map((x) => ({ ...x, file: x.r.file }));
  const reviewPath = reviewItems.length ? buildReview(reviewItems, outDir) : null;

  const elapsed = (Date.now() - t0) / 1000;
  const summary = {
    generatedAt: new Date().toISOString(), lang: o.lang, clips: results.length, missingFiles: missing.length, orphans: results.filter((r) => r.orphan).length,
    thresholds: THRESHOLDS, asr: asrNote, stats, flaggedClips: flagged.length, reviewMp3: reviewPath ? path.relative(ROOT, reviewPath) : null,
    reviewCount: reviewItems.length, flaggedOmittedFromReview: Math.max(0, flagged.length - flaggedPick.length), seed: o.seed, elapsedSec: Math.round(elapsed),
    byLang: Object.fromEntries(langs.map((l) => [l, { clips: results.filter((r) => r.lang === l).length, flagged: flagged.filter((r) => r.lang === l).length }])),
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));

  // report.md
  const md = [];
  md.push('# Báo cáo kiểm định giọng đọc (T147)', '');
  md.push(`- Thời điểm: ${summary.generatedAt}; ngôn ngữ: ${o.lang}; số clip: ${results.length}; thiếu file: ${missing.length}; clip không có văn bản chuẩn: ${summary.orphans}`);
  md.push(`- ASR: ${asrNote}`);
  md.push(`- Ngưỡng: ${THRESHOLDS.secPerSyllable.min}–${THRESHOLDS.secPerSyllable.max} s/âm tiết; im lặng đầu/cuối < ${THRESHOLDS.silenceMs} ms; ${THRESHOLDS.lufs.target} LUFS ±${THRESHOLDS.lufs.tol}, true peak ≤ ${THRESHOLDS.truePeakMax} dBTP; CER > ${THRESHOLDS.cerMax * 100}% bị cờ.`);
  md.push('- Chữ cái (đọc chậm kiểu giáo viên) không chấm độ dài/CER. Kết quả chỉ để sàng lọc; **nghe thật là việc H2 (phụ huynh)**.', '');
  md.push('## Tổng hợp theo tiêu chí', '', '| Tiêu chí | Đạt | Cờ | N/A |', '|---|---|---|---|');
  for (const k of crit) md.push(`| ${k} | ${stats[k].pass} | ${stats[k].fail} | ${stats[k].na} |`);
  md.push('', `Clip bị cờ: ${flagged.length}/${results.length}.`, '');
  if (missingEntries.length) { md.push('## Thiếu file', '', ...missingEntries.map((m) => `- ${m.ref}`), ''); }
  md.push('## Clip bị cờ', '', '| Ref | Cờ |', '|---|---|');
  for (const r of flaggedSorted) md.push(`| ${r.ref} | ${r.flags.map((f) => `**${f.k}**: ${f.msg}`).join('<br>').replace(/\|/g, '\\|')} |`);
  md.push('', '## Thứ tự trong review.mp3', '');
  if (reviewPath) {
    md.push(`File: \`${path.relative(ROOT, reviewPath)}\` (mỗi clip cách 0,5 s im lặng). ${summary.flaggedOmittedFromReview ? `Có ${summary.flaggedOmittedFromReview} clip cờ không đưa vào (giới hạn --max-flagged ${o.maxFlagged}).` : ''}`, '');
    reviewItems.forEach((x, i) => md.push(`${i + 1}. ${x.r.ref} — ${x.why}${x.r.expected ? ` — "${x.r.expected}"` : ''}`));
  } else md.push('(không tạo được review.mp3)');
  md.push('', '## Số đo từng clip', '', '| Ref | Dài (s) | Âm tiết | s/âm tiết | Im đầu/cuối (ms) | LUFS | TP (dBTP) | CER |', '|---|---|---|---|---|---|---|---|');
  for (const r of results) md.push(`| ${r.ref} | ${fmt(r.duration)} | ${r.syllables ?? ''} | ${fmt(r.secPerSyl)} | ${r.leadMs ?? ''}/${r.trailMs ?? ''} | ${fmt(r.lufs, 1)} | ${fmt(r.truePeak, 1)} | ${r.cer == null ? 'n/a' : (r.cer * 100).toFixed(0) + '%'} |`);
  fs.writeFileSync(path.join(outDir, 'report.md'), md.join('\n') + '\n');
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2));

  console.log(`Xong sau ${elapsed.toFixed(0)}s: ${flagged.length}/${results.length} clip bị cờ.`);
  for (const k of crit) console.log(`  ${k}: đạt ${stats[k].pass}, cờ ${stats[k].fail}, n/a ${stats[k].na}`);
  console.log(`Báo cáo: ${path.join(o.out, 'report.md')}; review: ${summary.reviewMp3 ?? '(không có)'}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
