import type { AiDifficulty } from '@/ai/profiles';
import { AI_PROFILES } from '@/ai/profiles';

/** Player preferences that survive a restart, stored in `localStorage`. */
export interface Settings {
  difficulty: AiDifficulty;
}

const STORAGE_KEY = 'slekters-gang:settings';
const DEFAULTS: Settings = { difficulty: 'normal' };

export function loadSettings(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Settings>;
    const difficulty =
      stored.difficulty && stored.difficulty in AI_PROFILES
        ? stored.difficulty
        : DEFAULTS.difficulty;
    return { difficulty };
  } catch {
    // Storage can be unavailable (private mode) or corrupted; fall back silently.
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Not being able to save preferences must never break the game.
  }
}
