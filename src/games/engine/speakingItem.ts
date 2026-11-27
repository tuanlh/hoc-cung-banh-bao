import { useSyncExternalStore } from 'react';

/**
 * Mục đang được giọng đọc (để ContentLabel highlight đúng lúc đọc). Store nhỏ ngoài React.
 * `token` bảo đảm lần đọc cũ xong muộn không xoá id của lần đọc mới.
 */
let current: string | undefined;
let currentToken = 0;
let seq = 0;

/** Token mới, duy nhất toàn app (nhiều GameHost nối nhau không đụng token). */
export function nextSpeakingToken(): number {
  return ++seq;
}
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function setSpeaking(id: string, token: number): void {
  current = id;
  currentToken = token;
  emit();
}

/** Xoá nếu `token` còn hiện hành. Không truyền token = xoá bất kể (rời game). */
export function clearSpeaking(token?: number): void {
  if (token !== undefined && token !== currentToken) return;
  if (current === undefined) return;
  current = undefined;
  emit();
}

export function getSpeakingItem(): string | undefined {
  return current;
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Id mục đang được đọc (hoặc undefined). Dùng: `highlight={useSpeakingItem() === item.id}`. */
export function useSpeakingItem(): string | undefined {
  return useSyncExternalStore(subscribe, getSpeakingItem, getSpeakingItem);
}
