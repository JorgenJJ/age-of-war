import type { GameConfig } from '@/config/balance';
import { DEFAULT_CONFIG } from '@/config/balance';
import type { ContentDb } from '@/content/ContentDb';
import type { BuildingDef, ProjectileDef, TurretDef, UnitDef } from '@/content/types';
import { EventBus } from '@/core/EventBus';
import { Rng } from '@/core/rng';
import type { SimEvents } from './events';
import type { Team } from './types';
import { directionOf } from './types';

/**
 * The complete, mutable state of one match.
 *
 * `World` is deliberately a bag of plain data: systems (`src/sim/systems`) and
 * commands (`src/sim/commands.ts`) are the only code that changes it, and
 * rendering/UI only read it. There are no classes with hidden state, which keeps
 * the state easy to inspect, test and — later — serialise for save games.
 */
export interface World {
  /** Simulated seconds since the match started. */
  time: number;
  /** Number of simulation steps taken. */
  tick: number;
  readonly config: GameConfig;
  readonly content: ContentDb;
  /** The only source of randomness the simulation may use. */
  readonly rng: Rng;
  /** Facts published by the simulation; see {@link SimEvents}. */
  readonly events: EventBus<SimEvents>;
  readonly sides: Record<Team, Side>;
  /** The shared wave clock: both sides send their wave when `timer` reaches zero. */
  readonly wave: WaveClock;
  /** Every unit on the field, including ones playing their death animation. */
  units: Unit[];
  projectiles: Projectile[];
  /** `null` while the match is running. */
  outcome: { winner: Team } | null;
  /** Counter for unique entity ids. */
  nextId: number;
}

/** Everything one commander owns. */
export interface Side {
  readonly team: Team;
  gold: number;
  /** Total experience earned. It is a threshold for evolving, not a currency. */
  xp: number;
  eraId: string;
  readonly base: Base;
  /**
   * The side's outpost out on the lane, or `null` in a match without
   * fortifications. A broken outpost stays here (with `hp` 0) as a ruin.
   */
  readonly outpost: Outpost | null;
  /**
   * The camp's building plots (`null` = empty), indexed `row * columns + column`
   * as described at `GameConfig.camp`. The length never changes.
   */
  buildings: (Building | null)[];
  readonly stats: SideStats;
}

export interface SideStats {
  unitsDeployed: number;
  kills: number;
  losses: number;
  goldEarned: number;
}

/** A constructed production building standing on a camp plot. */
export interface Building {
  readonly def: BuildingDef;
  /** 1 when new; raised by upgrades. Higher levels send out stronger units. */
  level: number;
  /** Whether the building's equipment (`BuildingDef.equipment`) has been bought. */
  equipped: boolean;
}

export interface WaveClock {
  /** Number of waves launched so far. */
  number: number;
  /** Seconds until the next wave. */
  timer: number;
  /** Seconds since the last wave was launched (drives animations). */
  sinceLaunch: number;
}

export interface Base {
  readonly kind: 'base';
  readonly team: Team;
  /** Centre of the base. */
  readonly x: number;
  /** The edge facing the battlefield: units come out here and attackers stop here. */
  readonly frontX: number;
  hp: number;
  maxHp: number;
  /** Unlocked turret slots, bottom to top. `null` = empty. */
  turrets: (Turret | null)[];
  /** The built-in tower weapon (`EraDef.baseTower`), or `null` without one. */
  tower: Turret | null;
}

/**
 * A wall across the lane with a guard tower behind it. While it stands, enemy
 * units cannot pass: it is the structure they march on and attack. The tower
 * shoots until the wall is broken.
 */
export interface Outpost {
  readonly kind: 'outpost';
  readonly team: Team;
  /** Centre of the wall. */
  readonly x: number;
  /** The wall's edge facing the enemy: attackers stop here. */
  readonly frontX: number;
  hp: number;
  maxHp: number;
  tower: Turret;
}

/** Something built that blocks the lane and can be attacked by everything. */
export type Structure = Base | Outpost;

export interface Turret {
  readonly def: TurretDef;
  /** Seconds until the next shot. */
  cooldown: number;
  /** Seconds since the last shot (drives the recoil animation). */
  sinceShot: number;
}

export type UnitState = 'walk' | 'idle' | 'attack' | 'dying';

export interface Unit {
  readonly kind: 'unit';
  readonly id: number;
  readonly def: UnitDef;
  readonly team: Team;
  /**
   * Depth row, from the camp row of the building that produced the unit.
   * Visual only: it spreads the army out on the ground, but units in all rows
   * fight together.
   */
  readonly row: number;
  /** Number of the wave the unit left with. A wave marches at a common pace. */
  readonly wave: number;
  /** Level of the building that produced the unit (1 = ordinary). */
  readonly level: number;
  /** Health at full strength: the definition's `maxHp` scaled by `power`. */
  readonly maxHp: number;
  /** Multiplier on the definition's health and attack damage, from level and wave. */
  readonly power: number;
  x: number;
  /**
   * Height above the ground: constant for flying units, shrinking to zero for
   * a unit that is dropping to the ground (it cannot act until it has landed).
   */
  altitude: number;
  hp: number;
  state: UnitState;
  /** Whether the unit moved during the last step (it may attack at the same time). */
  moving: boolean;
  /** Seconds until a new attack may start. */
  cooldown: number;
  /** Seconds into the current attack animation, or -1 when not attacking. */
  attackTime: number;
  /** Whether the current attack has already dealt its damage / fired. */
  attackDelivered: boolean;
  /** Total distance walked; drives the walk cycle so feet match ground speed. */
  walked: number;
  /** Seconds since death, while `state === 'dying'`. */
  deathTime: number;
}

/**
 * The depth row of a base and everything mounted on it: just behind row 0.
 * Like `Unit.row` this only matters for drawing.
 */
export const BASE_ROW = -0.5;

/** Anything that can be shot at or hit. */
export type Target = Unit | Structure;

export interface Projectile {
  readonly id: number;
  readonly def: ProjectileDef;
  readonly team: Team;
  readonly damage: number;
  readonly fromX: number;
  /** Launch height above the ground. */
  readonly fromHeight: number;
  /** Depth row it was launched from (visual only, may be fractional). */
  readonly fromRow: number;
  /** Depth row of what it was aimed at (visual only). */
  readonly toRow: number;
  /** Whether it was aimed at a flying unit; decides who a stray or splashing hit can reach. */
  readonly air: boolean;
  /** Fraction of the gold bounty paid if this projectile kills (see `TurretDef.bountyShare`). */
  readonly bountyShare: number;
  /** Current aim point; follows the target while it is alive. */
  toX: number;
  toHeight: number;
  target: Target | null;
  elapsed: number;
  /** Total flight time in seconds. */
  readonly duration: number;
}

export interface CreateWorldOptions {
  content: ContentDb;
  /** Overrides for the default rules. */
  config?: Partial<GameConfig>;
  /** Seed for the match's random number generator. */
  seed?: number;
}

/** A weapon ready to be mounted. A freshly placed one needs a moment before its first shot. */
export function createTurret(def: TurretDef): Turret {
  return { def, cooldown: 0.5, sinceShot: 999 };
}

/**
 * Builds the initial state of a match: two full-health bases with empty camps
 * and their built-in defences, in the first era.
 */
export function createWorld(options: CreateWorldOptions): World {
  const config: GameConfig = { ...DEFAULT_CONFIG, ...options.config };
  const content = options.content;
  const firstEraId = content.eraOrder[0];
  if (firstEraId === undefined) throw new Error('Content has no eras.');
  const firstEra = content.eras.get(firstEraId);

  const createSide = (team: Team): Side => {
    const x = team === 'player' ? config.baseInset : config.worldWidth - config.baseInset;
    const unlockedSlots = config.turretSlotCosts.filter((cost) => cost === 0).length;
    const dir = directionOf(team);
    const frontX = x + dir * config.baseHalfWidth;
    const fortified = config.fortifications;
    const outpostFrontX = frontX + dir * config.outpost.distance;
    return {
      team,
      gold: config.startingGold,
      xp: 0,
      eraId: firstEra.id,
      base: {
        kind: 'base',
        team,
        x,
        frontX,
        hp: firstEra.baseHp,
        maxHp: firstEra.baseHp,
        turrets: new Array<Turret | null>(unlockedSlots).fill(null),
        tower:
          fortified && firstEra.baseTower !== undefined
            ? createTurret(content.turrets.get(firstEra.baseTower))
            : null,
      },
      outpost:
        fortified && firstEra.outpost
          ? {
              kind: 'outpost',
              team,
              x: outpostFrontX - dir * config.outpost.halfWidth,
              frontX: outpostFrontX,
              hp: firstEra.outpost.hp,
              maxHp: firstEra.outpost.hp,
              tower: createTurret(content.turrets.get(firstEra.outpost.tower)),
            }
          : null,
      buildings: new Array<Building | null>(config.camp.rows * config.camp.columns).fill(null),
      stats: { unitsDeployed: 0, kills: 0, losses: 0, goldEarned: 0 },
    };
  };

  return {
    time: 0,
    tick: 0,
    config,
    content,
    rng: new Rng(options.seed ?? 1),
    events: new EventBus<SimEvents>(),
    sides: { player: createSide('player'), enemy: createSide('enemy') },
    wave: { number: 0, timer: config.firstWaveDelay, sinceLaunch: Infinity },
    units: [],
    projectiles: [],
    outcome: null,
    nextId: 1,
  };
}
