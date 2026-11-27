// T147: unit test cho hàm thuần của tools/qa/lib/voicecheck.mjs (đếm âm tiết, CER, ngưỡng, parse ffmpeg).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countSyllables, cer, levenshtein, normalizeText, classifyDuration, speechDuration, classifySilence, classifyLoudness, classifyCer,
  parseEbur128, parseSilence, expectedSpeech, sampleSeeded,
} from '../../../tools/qa/lib/voicecheck.mjs';

test('countSyllables vi = số tiếng, bỏ dấu câu rời', () => {
  assert.equal(countSyllables('Con mèo kêu meo meo!', 'vi'), 5);
  assert.equal(countSyllables('  Chào bé  ... ', 'vi'), 2);
});

test('countSyllables en theo nguyên âm', () => {
  assert.equal(countSyllables('cat', 'en'), 1);
  assert.equal(countSyllables('banana', 'en'), 3);
  assert.equal(countSyllables('make', 'en'), 1);
  assert.equal(countSyllables('apple', 'en'), 2);
  assert.equal(countSyllables('as in apple', 'en'), 4);
});

test('normalize + levenshtein + cer', () => {
  assert.equal(normalizeText('  Chào, BÉ!  '), 'chào bé');
  assert.equal(levenshtein('kitten', 'sitting'), 3);
  assert.equal(cer('Chào bé', 'chào bé.'), 0);
  assert.equal(cer('abcd', 'abxd'), 0.25);
  assert.equal(cer('', ''), 0);
  assert.equal(cer('', 'a'), 1);
});

test('classifyDuration theo 0.18–0.45 s/âm tiết', () => {
  assert.equal(classifyDuration(1.0, 5).status, 'pass'); // 0.2
  assert.equal(classifyDuration(0.5, 5).status, 'short'); // 0.1
  assert.equal(classifyDuration(3, 5).status, 'long'); // 0.6
  assert.equal(classifyDuration(1, 0).status, 'na');
});

test('speechDuration trừ im lặng đầu/đuôi, không âm', () => {
  assert.equal(speechDuration(2.0, 150, 850), 1.0);
  assert.equal(speechDuration(2.0), 2.0);
  assert.equal(speechDuration(0.5, 400, 400), 0);
  assert.equal(speechDuration(0), 0);
  // Cùng clip 5 âm tiết: tổng 3 s bị "chậm" (0.6), nhưng giọng thực 1.4 s => 0.28 đạt.
  assert.equal(classifyDuration(3, 5).status, 'long');
  assert.equal(classifyDuration(speechDuration(3, 400, 1200), 5).status, 'pass');
  // Ngưỡng giữ nguyên: giọng thực vẫn chậm thì vẫn cờ.
  assert.equal(classifyDuration(speechDuration(3.5, 100, 100), 5).status, 'long');
  assert.equal(classifyDuration(speechDuration(1.0, 100, 100), 5).status, 'short');
});

test('classifySilence ngưỡng 300 ms', () => {
  assert.equal(classifySilence(100, 299).status, 'pass');
  assert.deepEqual(classifySilence(300, 10), { lead: true, trail: false, status: 'fail' });
  assert.equal(classifySilence(0, 450).trail, true);
});

test('classifyLoudness −16 LUFS ±2, TP ≤ −1', () => {
  assert.equal(classifyLoudness(-16, -3).status, 'pass');
  assert.equal(classifyLoudness(-18, -1).status, 'pass');
  assert.equal(classifyLoudness(-18.5, -3).status, 'fail');
  assert.equal(classifyLoudness(-14, -0.5).peakOk, false);
  assert.equal(classifyLoudness(-Infinity, null).status, 'na');
});

test('classifyCer ngưỡng 15%', () => {
  assert.equal(classifyCer(0.15), 'pass');
  assert.equal(classifyCer(0.16), 'fail');
  assert.equal(classifyCer(null), 'na');
});

test('parseEbur128 lấy khối Summary cuối', () => {
  const log = `[Parsed_ebur128_0 @ 0x1] t: 0.4 TARGET:-23 LUFS M: -20.1 S: -120.7 I: -20.1 LUFS LRA: 0.0 LU
[Parsed_ebur128_0 @ 0x1] Summary:

  Integrated loudness:
    I:         -15.8 LUFS
    Threshold: -25.9 LUFS

  Loudness range:
    LRA:         1.2 LU
    Threshold: -35.9 LUFS
    LRA low:   -17.0 LUFS
    LRA high:  -15.8 LUFS

  True peak:
    Peak:       -2.3 dBFS
`;
  assert.deepEqual(parseEbur128(log), { lufs: -15.8, lra: 1.2, truePeak: -2.3 });
  assert.equal(parseEbur128('Summary:\n I: -inf LUFS\n').lufs, -Infinity);
});

test('parseSilence tính im lặng đầu/cuối', () => {
  const log = `[silencedetect @ 1] silence_start: 0
[silencedetect @ 1] silence_end: 0.35 | silence_duration: 0.35
[silencedetect @ 1] silence_start: 1.5
`;
  assert.deepEqual(parseSilence(log, 2.0), { leadMs: 350, trailMs: 500 });
  assert.deepEqual(parseSilence('', 2.0), { leadMs: 0, trailMs: 0 });
  const mid = '[s] silence_start: 0.8\n[s] silence_end: 1.0 | silence_duration: 0.2\n';
  assert.deepEqual(parseSilence(mid, 2.0), { leadMs: 0, trailMs: 0 });
});

test('expectedSpeech: chữ cái bỏ, parts chỉ lấy chuỗi', () => {
  assert.equal(expectedSpeech({ text: 'x', letter: { letter: 'A' } }), null);
  assert.equal(expectedSpeech({ text: '[]', parts: ['A', 300, 'as in apple'] }), 'A as in apple');
  assert.equal(expectedSpeech({ text: 'cat' }), 'cat');
});

test('sampleSeeded tái lập và không lặp', () => {
  const xs = Array.from({ length: 50 }, (_, i) => i);
  const a = sampleSeeded(xs, 20, 147);
  assert.deepEqual(a, sampleSeeded(xs, 20, 147));
  assert.equal(new Set(a).size, 20);
  assert.notDeepEqual(a, sampleSeeded(xs, 20, 148));
  assert.equal(sampleSeeded(xs, 99, 1).length, 50);
});
