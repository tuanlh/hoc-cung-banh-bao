/**
 * Sinh mẫu Azure Speech để so với local (VieNeu/Kokoro). Cùng câu với tools/tts-local/samples.py.
 * Cần AZURE_SPEECH_KEY + AZURE_SPEECH_REGION trong .env.tools (hoặc biến môi trường).
 * Chạy: npx tsx tools/gen-voice/azure-samples.ts  → tools/tts-local/samples/azure/*.mp3
 */
import fs from 'node:fs';
import path from 'node:path';

const envFile = path.resolve(__dirname, '..', '..', '.env.tools');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const VI = 'Chào buổi sáng Bánh Bao! Mình cùng học nào! Hoan hô, Bánh Bao giỏi quá!';
const EN = 'Dog. Apple. Banana. Cat.';
const VOICES: { voice: string; lang: 'vi-VN' | 'en-US'; text: string }[] = [
  { voice: 'vi-VN-HoaiMyNeural', lang: 'vi-VN', text: VI },
  { voice: 'vi-VN-NamMinhNeural', lang: 'vi-VN', text: VI },
  { voice: 'en-US-AnaNeural', lang: 'en-US', text: EN }, // giọng bé gái
  { voice: 'en-US-JennyNeural', lang: 'en-US', text: EN },
  { voice: 'en-US-AriaNeural', lang: 'en-US', text: EN },
];

async function main() {
  const key = process.env.AZURE_SPEECH_KEY, region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error('Thiếu AZURE_SPEECH_KEY / AZURE_SPEECH_REGION trong .env.tools');
  const out = path.resolve(__dirname, '..', 'tts-local', 'samples', 'azure');
  fs.mkdirSync(out, { recursive: true });
  for (const v of VOICES) {
    const ssml = `<speak version="1.0" xml:lang="${v.lang}"><voice name="${v.voice}">${v.text}</voice></speak>`;
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-48khz-192kbitrate-mono-mp3',
        'User-Agent': 'content-tools',
      },
      body: ssml,
    });
    if (!res.ok) { console.log('FAIL', v.voice, res.status, await res.text()); continue; }
    fs.writeFileSync(path.join(out, `${v.voice}.mp3`), Buffer.from(await res.arrayBuffer()));
    console.log('OK', v.voice);
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
