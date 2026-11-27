import fs from 'node:fs';
import path from 'node:path';
import {
  ASSETS, AUDIO_EXTS, VOICE_CACHE, collectVoiceNeeds, loadContent, loadVoiceCache, loadVoiceConfig, voiceHash, effectiveVoiceConfig,
} from '../lib/content';
import { adapters, closeLocalWorker } from './adapters';

// Nạp khoá TTS từ .env.tools (không commit).
const envFile = path.resolve(__dirname, '..', '..', '.env.tools');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

export async function genVoice(opts: { provider?: string } = {}) {
  const cfg = loadVoiceConfig();
  if (opts.provider) cfg.provider = opts.provider;
  const c = loadContent();
  if (c.errors.length) throw new Error(c.errors.join('\n'));
  const cache = loadVoiceCache();
  let made = 0, skipped = 0;
  for (const n of collectVoiceNeeds(c)) {
    const ncfg = effectiveVoiceConfig(n, cfg);
    const adapter = adapters[ncfg.provider];
    if (!adapter) throw new Error(`Provider không hỗ trợ: ${ncfg.provider}`);
    const hash = voiceHash(n, ncfg);
    const existing = AUDIO_EXTS.map((e) => path.join(ASSETS, 'audio', n.ref + e)).find(fs.existsSync);
    if (existing && cache[n.ref]?.hash === hash) { skipped++; continue; }
    const out = await adapter.synthesize({ ref: n.ref, lang: n.lang, text: n.text, cfg: ncfg, rate: n.rate, parts: n.parts, letter: n.letter });
    for (const e of AUDIO_EXTS) fs.rmSync(path.join(ASSETS, 'audio', n.ref + e), { force: true });
    const dest = path.join(ASSETS, 'audio', n.ref + out.ext);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, out.data);
    cache[n.ref] = { hash, ...(out.placeholder ? { placeholder: true } : {}) };
    made++;
  }
  fs.writeFileSync(VOICE_CACHE, JSON.stringify(cache, null, 2));
  closeLocalWorker();
  return { made, skipped };
}

if (require.main === module) {
  const provider = process.argv.find((a) => a.startsWith('--provider='))?.split('=')[1];
  genVoice({ provider }).then((r) => console.log(`content:voice OK — tạo ${r.made}, bỏ qua (cache) ${r.skipped}`)).catch((e) => { console.error(e.message); process.exit(1); });
}
