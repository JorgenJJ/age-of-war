import type { AiDifficulty } from '@/ai/profiles';
import { AI_PROFILES } from '@/ai/profiles';
import type { OrientationChoice } from '@/ui/OrientationController';
import { ORIENTATION_CHOICES } from '@/ui/OrientationController';

/** Player preferences that survive a restart, stored in `localStorage`. */
export interface Settings {
  difficulty: AiDifficulty;
  orientation: OrientationChoice;
}

const STORAGE_KEY = 'slekters-gang:settings';
const DEFAULTS: Settings = { difficulty: 'normal', orientation: 'auto' };

export function loadSettings(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Settings>;
    return {
      difficulty:
        stored.difficulty && stored.difficulty in AI_PROFILES
          ? stored.difficulty
          : DEFAULTS.difficulty,
      orientation:
        stored.orientation && ORIENTATION_CHOICES.includes(stored.orientation)
          ? stored.orientation
          : DEFAULTS.orientation,
    };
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
