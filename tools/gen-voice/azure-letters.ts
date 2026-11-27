/**
 * Mẫu đọc chữ cái "A" bằng Azure (giọng Ana) với nhiều cách điều khiển SSML, để phụ huynh nghe chọn.
 * Chạy: npx tsx tools/gen-voice/azure-letters.ts [chữ, mặc định A] → tools/tts-local/samples/azure-letters/*.mp3
 */
import fs from 'node:fs';
import path from 'node:path';

const envFile = path.resolve(__dirname, '..', '..', '.env.tools');
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

const VOICE = 'en-US-AnaNeural';
const L = (process.argv[2] ?? 'A').toUpperCase();
const WORD = process.argv[3] ?? 'apple';
const IPA: Record<string, string> = { A: 'eɪ', B: 'biː', F: 'ɛf', S: 'ɛs', W: 'ˈdʌbəl.juː' };
const SAPI: Record<string, string> = { A: 'ey', B: 'b iy', F: 'eh f', S: 'eh s', W: 'd ah b 1 ax l y uw' };
const ipa = IPA[L] ?? L, sapi = SAPI[L] ?? L.toLowerCase();

const say = `<say-as interpret-as="characters">${L}</say-as>`;
const ph = `<phoneme alphabet="ipa" ph="${ipa}">${L}</phoneme>`;
const phLong = `<phoneme alphabet="ipa" ph="${ipa}ː">${L}</phoneme>`;
const sapiTag = `<phoneme alphabet="sapi" ph="${sapi}">${L}</phoneme>`;
const teacher = (t: string) => `${t}<break time="450ms"/>${t} as in ${WORD}<break time="450ms"/>${t}`;

// [tên file, thân SSML (bên trong <voice>)]
const VARIANTS: [string, string][] = [
  ['1-chuky-sayas', say],
  ['2-chuky-ipa', ph],
  ['3-chuky-sapi', sapiTag],
  ['4-ipa-keodai', phLong],
  ['5-ipa-cham-nhan', `<prosody rate="-35%"><emphasis level="strong">${ph}</emphasis></prosody>`],
  ['6-ipa-cao-giong', `<prosody rate="-25%" pitch="+8%">${ph}</prosody>`],
  ['7-ipa-cuoi-cau', `${ph}.`],
  ['8-giaovien-ipa', `<prosody rate="-12%">${teacher(ph)}</prosody>`],
  ['9-giaovien-sayas', `<prosody rate="-12%">${teacher(say)}</prosody>`],
  ['10-giaovien-ipa-cham', `<prosody rate="-25%">${teacher(phLong)}</prosody>`],
];

async function main() {
  const key = process.env.AZURE_SPEECH_KEY, region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error('Thiếu AZURE_SPEECH_KEY / AZURE_SPEECH_REGION');
  const out = path.resolve(__dirname, '..', 'tts-local', 'samples', 'azure-letters');
  fs.mkdirSync(out, { recursive: true });
  for (const [name, body] of VARIANTS) {
    const ssml = `<speak version="1.0" xml:lang="en-US"><voice name="${VOICE}">${body}</voice></speak>`;
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-48khz-192kbitrate-mono-mp3', 'User-Agent': 'content-tools' },
      body: ssml,
    });
    const file = `Ana-${L}-${name}.mp3`;
    if (!res.ok) { console.log('FAIL', file, res.status, await res.text()); continue; }
    fs.writeFileSync(path.join(out, file), Buffer.from(await res.arrayBuffer()));
    console.log('OK', file);
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
