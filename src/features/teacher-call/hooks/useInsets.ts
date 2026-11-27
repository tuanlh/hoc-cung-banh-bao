import { useContext } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

const ZERO = { top: 0, bottom: 0, left: 0, right: 0 };

/** Inset an toàn; thiếu SafeAreaProvider (test) thì coi = 0. */
export function useInsets() {
  return useContext(SafeAreaInsetsContext) ?? ZERO;
}
