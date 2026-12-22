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
   * handicap the AI, higher values let it out-build the player.
   */
  incomeMultiplier: number;
  /**
   * Longest time, in seconds of income, the AI is willing to save up for a
   * purchase. Keeps it from sitting on its gold while the opponent builds.
   */
  patience: number;
  /**
   * How building choice depends on price: weight = cost ^ costBias.
   * Negative favours cheap buildings, 0 treats all buildings alike.
   */
  costBias: number;
  /**
   * Whether the AI arranges its camp sensibly: melee units in the front
   * columns, ranged units in the back ones. Without it, buildings go on random
   * plots — and rock throwers may end up leading the charge.
   */
  smartFormation: boolean;
  /** Relative likelihood of investing in base defences instead of a building. */
  turretInterest: number;
  /** Enemy units that must be on the field before the special ability is used. */
  abilityMinTargets: number;
}

export type AiDifficulty = 'easy' | 'normal' | 'hard';

export const AI_PROFILES: Record<AiDifficulty, AiProfile> = {
  easy: {
    id: 'easy',
    name: 'Lett',
    thinkInterval: [2, 3.5],
    incomeMultiplier: 0.65,
    patience: 45,
    costBias: -0.8,
    smartFormation: false,
    turretInterest: 0.12,
    abilityMinTargets: 7,
  },
  normal: {
    id: 'normal',
    name: 'Middels',
    thinkInterval: [1, 2],
    incomeMultiplier: 1,
    patience: 25,
    costBias: -0.4,
    smartFormation: true,
    turretInterest: 0.1,
    abilityMinTargets: 5,
  },
  hard: {
    id: 'hard',
    name: 'Vanskelig',
    thinkInterval: [0.5, 1.2],
    incomeMultiplier: 1.4,
    patience: 20,
    costBias: -0.2,
    smartFormation: true,
    turretInterest: 0.08,
    abilityMinTargets: 4,
  },
};
