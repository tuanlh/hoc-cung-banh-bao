/** Câu thoại VI có chỗ trống `{item}`: tách thành clip VI trước (`<id>-a`), clip EN của mục, clip VI sau (`<id>-b`). */
export const ITEM_TOKEN = '{item}';

export interface ItemPromptParts {
  /** Phần trước `{item}` (đã trim); undefined nếu rỗng. */
  a?: string;
  /** Phần sau `{item}` (bỏ dấu phẩy/khoảng trắng đầu, trim); undefined nếu rỗng. */
  b?: string;
}

export function hasItemToken(text: string): boolean {
  return text.includes(ITEM_TOKEN);
}

/** Tách câu quanh `{item}`; trả null nếu câu không có `{item}`. */
export function splitItemText(text: string): ItemPromptParts | null {
  const i = text.indexOf(ITEM_TOKEN);
  if (i < 0) return null;
  const a = text.slice(0, i).trim();
  const b = text.slice(i + ITEM_TOKEN.length).replace(/^[\s,]+/, '').trim();
  return { ...(a ? { a } : {}), ...(b ? { b } : {}) };
}

/** Ref clip phần trước/sau của một ref gốc (`vi/prompt-jigsaw` → `vi/prompt-jigsaw-a`). */
export const itemPartRef = (ref: string, part: 'a' | 'b'): string => `${ref}-${part}`;
