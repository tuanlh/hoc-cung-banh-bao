import { createMMKV } from 'react-native-mmkv';

const mmkv = createMMKV({ id: 'banhbao' });

export const storage = {
  getJson<T>(key: string): T | undefined {
    const raw = mmkv.getString(key);
    if (raw === undefined) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined; // dữ liệu hỏng → coi như chưa có
    }
  },
  setJson(key: string, value: unknown): void {
    mmkv.set(key, JSON.stringify(value));
  },
  remove(key: string): void {
    mmkv.remove(key);
  },
};

export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/**
 * Đọc dữ liệu có `schemaVersion`; chạy tuần tự migrations[v] (v → v+1) tới `current`.
 * Không có dữ liệu/hỏng/phiên bản tương lai → trả về defaults.
 */
export function loadVersioned<T extends { schemaVersion: number }>(
  key: string,
  current: number,
  defaults: () => T,
  migrations: Record<number, Migration> = {},
): T {
  const stored = storage.getJson<Record<string, unknown> & { schemaVersion?: number }>(key);
  if (!stored || typeof stored.schemaVersion !== 'number' || stored.schemaVersion > current) return defaults();
  let data: Record<string, unknown> = stored;
  for (let v = stored.schemaVersion; v < current; v++) {
    const m = migrations[v];
    if (!m) return defaults();
    data = { ...m(data), schemaVersion: v + 1 };
  }
  return data as unknown as T;
}
