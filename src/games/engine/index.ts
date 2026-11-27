export {
  GameHost,
  HINT_BY_TYPE,
  pickNoRepeat,
  lessonAudioRefs,
  HOME_HOLD_SECONDS,
  CORRECT_SFX,
  CORRECT_PAUSE_MS,
  ADAPTIVE_PROMPT_MS,
  ADAPTIVE_POINT_MS,
  isAdaptiveScaffoldActive,
  withTimeout,
} from './GameHost';
export { registerGame, getGame, registeredGameTypes, clearRegistry } from './registry';
export { useSpeakingItem } from './speakingItem';
export { defineLegacyGame } from './types';
export type { GameApi, GameDefinition, GameProps, GameSlot, HintTargetMeta, LegacyGameDefinition } from './types';
