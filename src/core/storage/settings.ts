import { create } from 'zustand';
import { loadVersioned, storage } from './index';

export interface ParentSettings {
  schemaVersion: 1;
  sessionLimitMin: number;
  restMin: number | null;
  musicEnabled: boolean;
  musicVolume: number;
  voiceVolume: number;
}

export const SETTINGS_RANGES = {
  sessionLimitMin: { min: 10, max: 60, step: 5 },
  restMin: { min: 15, max: 240 },
  musicVolume: { min: 0, max: 1 },
  voiceVolume: { min: 0.5, max: 1 },
} as const;

export const defaultSettings = (): ParentSettings => ({
  schemaVersion: 1,
  sessionLimitMin: 30,
  restMin: null,
  musicEnabled: true,
  musicVolume: 0.3,
  voiceVolume: 1,
});

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function sanitizeSettings(s: ParentSettings): ParentSettings {
  const r = SETTINGS_RANGES;
  const step = r.sessionLimitMin.step;
  return {
    ...s,
    sessionLimitMin: clamp(Math.round(s.sessionLimitMin / step) * step, r.sessionLimitMin.min, r.sessionLimitMin.max),
    restMin: s.restMin === null ? null : clamp(Math.round(s.restMin), r.restMin.min, r.restMin.max),
    musicVolume: clamp(s.musicVolume, r.musicVolume.min, r.musicVolume.max),
    voiceVolume: clamp(s.voiceVolume, r.voiceVolume.min, r.voiceVolume.max),
  };
}

const KEY = 'parentSettings';

interface SettingsStore extends ParentSettings {
  update(patch: Partial<Omit<ParentSettings, 'schemaVersion'>>): void;
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...sanitizeSettings(loadVersioned<ParentSettings>(KEY, 1, defaultSettings)),
  update(patch) {
    const { update: _u, ...cur } = get();
    void _u;
    const next = sanitizeSettings({ ...cur, ...patch });
    storage.setJson(KEY, next);
    set(next);
  },
}));
