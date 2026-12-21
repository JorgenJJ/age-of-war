/**
 * Global match rules and economy numbers.
 *
 * These are the era-independent "knobs" of the game. Per-unit and per-era
 * numbers live with the content in `src/content`. A `GameConfig` is passed into
 * every match, so tests and future game modes can override single values:
 *
 * ```ts
 * createWorld({ content, config: { ...DEFAULT_CONFIG, startingGold: 1000 } });
 * ```
 */
export interface GameConfig {
  /** Length of the battlefield in world units. */
  worldWidth: number;
  /** Distance from each end of the world to the centre of the base there. */
  baseInset: number;
  /** Distance from the centre of a base to its front edge (where units spawn and attackers stop). */
  baseHalfWidth: number;
  /** Height at which projectiles strike a base. */
  baseHitHeight: number;

  /** Gold each side starts with. */
  startingGold: number;
  /** Gold trickling in per second, independent of kills. */
  passiveGoldPerSecond: number;
  /** Fraction of a dead unit's XP bounty that its *owner* receives as consolation. */
  xpShareOnLoss: number;

  /** Maximum number of units waiting in the training queue. */
  maxQueueLength: number;
  /** Minimum free gap kept between two friendly units in the column. */
  unitSpacing: number;
  /** Seconds a dead unit remains in the world for its death animation. */
  deathDuration: number;

  /**
   * Price of each turret slot, by index. The length is the maximum number of
   * slots; a price of 0 means the slot is available from the start.
   */
  turretSlotCosts: readonly number[];
  /** Fraction of the purchase price returned when a turret is sold. */
  turretSellRefund: number;
  /**
   * Where turrets sit on a base, shared by the simulation (projectile origin)
   * and the art (where the tower platforms are drawn). `x` is measured from the
   * base centre towards its front; slot `i` sits at `baseHeight + i * spacing`
   * above the ground.
   */
  turretMount: { x: number; baseHeight: number; spacing: number };
}

export const DEFAULT_CONFIG: GameConfig = {
  worldWidth: 1500,
  baseInset: 110,
  baseHalfWidth: 62,
  baseHitHeight: 46,

  startingGold: 150,
  passiveGoldPerSecond: 3,
  xpShareOnLoss: 0.25,

  maxQueueLength: 5,
  unitSpacing: 5,
  deathDuration: 0.7,

  turretSlotCosts: [0, 250, 600],
  turretSellRefund: 0.5,
  turretMount: { x: 34, baseHeight: 90, spacing: 32 },
};
