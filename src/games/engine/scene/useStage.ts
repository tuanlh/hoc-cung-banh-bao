import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import type { ViewHandle } from '../../../core/guidance';

/** Kích thước sân chơi (đo bằng onLayout). */
export function useStage() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
  }, []);
  return { width: size.width, height: size.height, ready: size.width > 0 && size.height > 0, onLayout };
}

/** Cờ "game còn gắn trên màn" để bỏ phần việc sau await. */
export function useAlive() {
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  return alive;
}

/** Ref ổn định theo khoá, để chỉ cho hệ gợi ý biết vật nào là đáp án. */
export function useRefMap() {
  const map = useRef<Record<string, React.RefObject<ViewHandle | null>>>({});
  return useCallback((key: string) => (map.current[key] ??= React.createRef<ViewHandle>()), []);
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
