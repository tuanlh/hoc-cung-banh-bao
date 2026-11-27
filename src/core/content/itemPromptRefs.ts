import { content as generated } from './generated/content.generated';
import { hasItemToken } from './itemPrompt';

/** Ref gốc các câu thoại VI có `{item}` (clip thật là `<ref>-a` / `<ref>-b`). Dùng để preload, không hardcode id. */
export const itemPromptRefs: string[] = generated.voiceLines
  .filter((v) => v.lang === 'vi' && hasItemToken(v.text))
  .map((v) => `${v.lang}/${v.id}`);
