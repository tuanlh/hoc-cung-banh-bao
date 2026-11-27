import type { GameTypeV2 } from '../../core/content/schema';
import type { GameDefinition } from './types';

const games = new Map<GameTypeV2, GameDefinition<any>>(); // eslint-disable-line @typescript-eslint/no-explicit-any

export function registerGame<P>(def: GameDefinition<P>): void {
  games.set(def.type, def);
}

export function getGame(type: GameTypeV2): GameDefinition<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const g = games.get(type);
  if (!g) throw new Error(`Chưa đăng ký game "${type}"`);
  return g;
}

export const registeredGameTypes = (): GameTypeV2[] => [...games.keys()];

/** Dùng trong test. */
export function clearRegistry(): void {
  games.clear();
}
