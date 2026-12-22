/**
 * Global match rules and economy numbers.
 *
 * These are the era-independent "knobs" of the game. Per-unit and per-era
 * numbers live with the content in `src/content`. A `GameConfig` is passed into
 * every match, so tests and future game modes can override single values:
 *
 * ```ts
 * createWorld({ content, config: { startingGold: 1000 } });
 * ```
 */
export interface GameConfig {
  /** Length of the battlefield in world units, camps included. */
  worldWidth: number;
  /** Distance from each end of the world to the centre of the base there. */
  baseInset: number;
  /** Distance from the centre of a base to its front edge (where units come out and attackers stop). */
  baseHalfWidth: number;
  /** Height at which projectiles strike a base. */
  baseHitHeight: number;

  /**
   * Whether the sides start with their built-in defences: the tower on the
   * base and the outpost out on the lane (see `EraDef.baseTower` and
   * `EraDef.outpost`). Without them the field is open from base to base.
   */
  fortifications: boolean;
  /**
   * The outpost: a wall across the lane with a guard tower behind it, standing
   * between a base and the middle of the field. Enemies must break the wall
   * before they can go on. `distance` is from the base's front edge to the
   * wall's front; the wall is `2 * halfWidth` thick and is struck at
   * `hitHeight`. `tower` places the muzzle of the tower's weapon, measured
   * from the wall's centre towards its front (so a negative `x` is behind the
   * wall) and above the ground; the art draws the tower there.
   */
  outpost: {
    distance: number;
    halfWidth: number;
    hitHeight: number;
    tower: { x: number; height: number };
  };
  /**
   * Where the base's built-in tower weapon sits, like `turretMount`: `x` from
   * the base centre towards its front, `height` above the ground.
   */
  baseTowerMount: { x: number; height: number };

  /** Gold each side starts with. */
  startingGold: number;
  /** Gold trickling in per second, independent of kills. */
  passiveGoldPerSecond: number;
  /** Fraction of a dead unit's XP bounty that its *owner* receives as consolation. */
  xpShareOnLoss: number;

  /** Seconds between two waves. Both sides send their wave at the same moment. */
  waveInterval: number;
  /** Seconds from the start of the match until the first wave. */
  firstWaveDelay: number;
  /**
   * The camp: a grid of building plots behind each base, which is also the
   * formation of every wave. A building's column decides how far forward its
   * unit starts (column 0 leads), and its row which depth row the unit walks
   * in (purely visual: units in all rows fight together).
   *
   * Plot index = `row * columns + column`. The remaining numbers place the
   * plots in the world (for drawing only): `spacing` between columns, `offset`
   * from the base centre back to column 0, and `rowShift` staggering each row.
   */
  camp: { rows: number; columns: number; spacing: number; offset: number; rowShift: number };
  /**
   * How the war hardens: from wave `fromWave` on, the units of every wave —
   * on both sides — are `perWave` stronger (health and damage) than those of
   * the wave before. Towers and walls do not grow, so the defences that
   * dominate the first minutes fade, and no match can last forever.
   */
  escalation: { fromWave: number; perWave: number };
  /** Distance between two columns of a wave as it leaves the base. */
  formationSpacing: number;
  /** Highest level a building can be upgraded to. New buildings are level 1. */
  buildingMaxLevel: number;
  /**
   * Price of upgrading a building from level `n` to `n + 1`, as a multiple of
   * its purchase price: `cost * n * upgradeCostFactor`.
   */
  upgradeCostFactor: number;
  /**
   * How much stronger the units of an upgraded building are: each level above
   * the first adds this fraction to their health, damage and bounty.
   */
  levelBonus: number;
  /** Fraction of everything spent on a building (levels and equipment included) that is returned when it is demolished. */
  buildingSellRefund: number;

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
  worldWidth: 2200,
  baseInset: 340,
  baseHalfWidth: 62,
  baseHitHeight: 46,

  fortifications: true,
  outpost: { distance: 320, halfWidth: 13, hitHeight: 20, tower: { x: -36, height: 58 } },
  baseTowerMount: { x: -16, height: 98 },

  startingGold: 250,
  passiveGoldPerSecond: 5,
  xpShareOnLoss: 0.25,

  waveInterval: 36,
  firstWaveDelay: 12,
  escalation: { fromWave: 12, perWave: 0.05 },
  camp: { rows: 3, columns: 4, spacing: 52, offset: 100, rowShift: 16 },
  formationSpacing: 32,
  buildingMaxLevel: 3,
  upgradeCostFactor: 1,
  levelBonus: 0.5,
  buildingSellRefund: 0.5,

  deathDuration: 0.7,

  turretSlotCosts: [0, 250, 600],
  turretSellRefund: 0.5,
  turretMount: { x: 34, baseHeight: 90, spacing: 32 },
};
