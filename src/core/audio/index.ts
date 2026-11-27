import { assets } from '../content';
import { AudioManagerImpl } from './AudioManager';
import { expoPlayerFactory } from './expoPlayer';

export { AudioManagerImpl } from './AudioManager';
export type { Channel, Player, PlayerFactory, PlayOptions } from './AudioManager';
export { configureAudioMode } from './expoPlayer';

/** Log cục bộ khi thiếu asset (T076): không crash, bỏ qua. */
export const missingAssets = new Set<string>();

export const AudioManager = new AudioManagerImpl(
  expoPlayerFactory,
  (ref) => assets.audio(ref),
  (ref) => {
    if (!missingAssets.has(ref)) {
      missingAssets.add(ref);
      console.warn('[audio] thiếu asset:', ref);
    }
  },
);
