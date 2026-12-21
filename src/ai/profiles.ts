/**
 * Difficulty settings for the computer opponent. A profile only tunes numbers;
 * the decision logic itself lives in `AiController.ts`.
 */
export interface AiProfile {
  id: string;
  /** Name shown in the difficulty picker. */
  name: string;
  /** Seconds between two decisions, picked at random in [min, max]. */
  thinkInterval: readonly [number, number];
  /**
   * Multiplier on passive income. 1 = same as the player; lower values
   * handicap the AI, higher values let it out-produce the player.
   */
  incomeMultiplier: number;
  /** Maximum number of own units on the field plus in training. */
  maxArmy: number;
  /**
   * How unit choice depends on price: weight = cost ^ costBias.
   * Negative favours cheap units, 0 treats all units alike.
   */
  costBias: number;
  /** Relative likelihood of investing in base defences instead of a unit. */
  turretInterest: number;
  /** Enemy units that must be on the field before the special ability is used. */
  abilityMinTargets: number;
}

export type AiDifficulty = 'easy' | 'normal' | 'hard';

export const AI_PROFILES: Record<AiDifficulty, AiProfile> = {
  easy: {
    id: 'easy',
    name: 'Lett',
    thinkInterval: [1.6, 2.8],
    incomeMultiplier: 0.6,
    maxArmy: 5,
    costBias: -0.8,
    turretInterest: 0.1,
    abilityMinTargets: 5,
  },
  normal: {
    id: 'normal',
    name: 'Middels',
    thinkInterval: [0.9, 1.8],
    incomeMultiplier: 1,
    maxArmy: 8,
    costBias: -0.4,
    turretInterest: 0.25,
    abilityMinTargets: 4,
  },
  hard: {
    id: 'hard',
    name: 'Vanskelig',
    thinkInterval: [0.5, 1.1],
    incomeMultiplier: 1.4,
    maxArmy: 12,
    costBias: -0.15,
    turretInterest: 0.35,
    abilityMinTargets: 3,
  },
};
