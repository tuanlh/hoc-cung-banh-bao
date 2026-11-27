import type React from 'react';
import { Dimensions, PixelRatio } from 'react-native';
import { stageScale } from '../ui-kit/viewport';
import { qaEvent } from './events';

/**
 * Sổ đăng ký vùng chạm cho bộ chạy QA trên máy (tools/qa/fast): app tự đo và in toạ độ PIXEL của các QaTarget ra logcat
 * (`QA_EVT {"e":"targets",...}`), để bộ chạy bơm `input tap/swipe` thật mà không phải dump cây giao diện (chậm, và treo khi
 * có animation). Chỉ chạy khi deep link có `report=1`; bản phát hành không bao giờ gọi tới (QaTarget trả null).
 */
export interface QaNode {
  measureInWindow(cb: (x: number, y: number, w: number, h: number) => void): void;
}
export interface QaEntry {
  id: string;
  ref: React.RefObject<unknown>;
  /** Dữ liệu kèm theo (vd đường nét cần tô, đơn vị dp tính từ góc trên-trái của vùng). */
  data: () => unknown;
}

export const REPORT_MS = 150;
/** Gửi lại dù không đổi, để bộ chạy bắt được trạng thái nếu lỡ dòng log trước đó. */
export const HEARTBEAT_REPORT_MS = 1500;

const entries = new Set<QaEntry>();
let timer: ReturnType<typeof setInterval> | undefined;
let last = '';
let lastAt = 0;

export function registerQaNode(entry: QaEntry): () => void {
  entries.add(entry);
  return () => {
    entries.delete(entry);
  };
}

async function measure(e: QaEntry): Promise<[string, number, number, number, number, unknown?] | undefined> {
  const node = e.ref.current as QaNode | null;
  if (!node?.measureInWindow) return undefined;
  const s = PixelRatio.get();
  return new Promise((resolve) => {
    const guard = setTimeout(() => resolve(undefined), 100); // view vừa bị gỡ: callback không bao giờ tới
    node.measureInWindow((x, y, w, h) => {
      clearTimeout(guard);
      if (!(w > 0 && h > 0)) return resolve(undefined);
      const data = e.data();
      const row: [string, number, number, number, number, unknown?] = [e.id, Math.round(x * s), Math.round(y * s), Math.round(w * s), Math.round(h * s)];
      if (data !== undefined) row.push(data);
      resolve(row);
    });
  });
}

/** Đo mọi vùng đang đăng ký và in ra nếu có thay đổi. */
export async function reportQaTargets(now = Date.now()): Promise<void> {
  const rows = (await Promise.all([...entries].map(measure))).filter(Boolean);
  rows.sort((a, b) => a![0].localeCompare(b![0]));
  const body = JSON.stringify(rows);
  if (body === last && now - lastAt < HEARTBEAT_REPORT_MS) return;
  last = body;
  lastAt = now;
  const screen = Dimensions.get('screen');
  const s = PixelRatio.get();
  // k = tỉ lệ sân khấu ảo: 1 dp logic = density × k điểm ảnh (dữ liệu kèm theo, vd đường tô, tính bằng dp logic).
  qaEvent('targets', { n: rows, density: s, k: stageScale(), w: Math.round(screen.width * s), h: Math.round(screen.height * s) });
}

export function setQaReport(on: boolean): void {
  if (timer) clearInterval(timer);
  timer = undefined;
  last = '';
  if (on) timer = setInterval(() => void reportQaTargets(), REPORT_MS);
}
