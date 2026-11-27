// T147: in JSON danh sách clip giọng cần có (ref, lang, text, parts, letter) từ pipeline content.
// Chạy: npx tsx tools/qa/voice-needs-dump.ts  (check-voice.mjs tự gọi).
import { collectVoiceNeeds, loadContent } from '../lib/content';

const needs = collectVoiceNeeds(loadContent()).map(({ ref, lang, text, source, parts, letter }) => ({ ref, lang, text, source, parts, letter }));
process.stdout.write(JSON.stringify(needs));
