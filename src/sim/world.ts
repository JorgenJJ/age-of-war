import type { GameConfig } from '@/config/balance';
import { DEFAULT_CONFIG } from '@/config/balance';
import type { ContentDb } from '@/content/ContentDb';
import type { AbilityDef, ProjectileDef, TurretDef, UnitDef } from '@/content/types';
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
  /** Every unit on the field, including ones playing their death animation. */
  units: Unit[];
  projectiles: Projectile[];
  /** Special abilities currently in progress. */
  abilities: ActiveAbility[];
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
  /** Units being trained; index 0 is in progress. */
  queue: TrainingOrder[];
  /** Seconds until the special ability is ready (0 = ready). */
  abilityCooldown: number;
  readonly stats: SideStats;
}

export interface SideStats {
  unitsTrained: number;
  kills: number;
  losses: number;
  goldEarned: number;
}

export interface TrainingOrder {
  readonly def: UnitDef;
  /** Seconds of training left. Stays at 0 while the spawn point is blocked. */
  remaining: number;
}

export interface Base {
  readonly kind: 'base';
  readonly team: Team;
  /** Centre of the base. */
  readonly x: number;
  /** The edge facing the battlefield: units spawn here and attackers stop here. */
  readonly frontX: number;
  hp: number;
  maxHp: number;
  /** Unlocked turret slots, bottom to top. `null` = empty. */
  turrets: (Turret | null)[];
}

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
  x: number;
  hp: number;
  state: UnitState;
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

/** Anything that can be shot at or hit. */
export type Target = Unit | Base;

export interface Projectile {
  readonly id: number;
  readonly def: ProjectileDef;
  readonly team: Team;
  readonly damage: number;
  readonly fromX: number;
  /** Launch height above the ground. */
  readonly fromHeight: number;
  /** Current aim point; follows the target while it is alive. */
  toX: number;
  toHeight: number;
  target: Target | null;
  elapsed: number;
  /** Total flight time in seconds. */
  readonly duration: number;
}

/** A running special ability. `state` belongs to the effect implementation. */
export interface ActiveAbility<State = unknown> {
  readonly id: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- params are typed by the effect
  readonly def: AbilityDef<any>;
  readonly team: Team;
  elapsed: number;
  state: State;
}

export interface CreateWorldOptions {
  content: ContentDb;
  /** Overrides for the default rules. */
  config?: Partial<GameConfig>;
  /** Seed for the match's random number generator. */
  seed?: number;
}

/** Builds the initial state of a match: two full-health bases in the first era. */
export function createWorld(options: CreateWorldOptions): World {
  const config: GameConfig = { ...DEFAULT_CONFIG, ...options.config };
  const content = options.content;
  const firstEraId = content.eraOrder[0];
  if (firstEraId === undefined) throw new Error('Content has no eras.');
  const firstEra = content.eras.get(firstEraId);

  const createSide = (team: Team): Side => {
    const x = team === 'player' ? config.baseInset : config.worldWidth - config.baseInset;
    const unlockedSlots = config.turretSlotCosts.filter((cost) => cost === 0).length;
    return {
      team,
      gold: config.startingGold,
      xp: 0,
      eraId: firstEra.id,
      base: {
        kind: 'base',
        team,
        x,
        frontX: x + directionOf(team) * config.baseHalfWidth,
        hp: firstEra.baseHp,
        maxHp: firstEra.baseHp,
        turrets: new Array<Turret | null>(unlockedSlots).fill(null),
      },
      queue: [],
      abilityCooldown: 0,
      stats: { unitsTrained: 0, kills: 0, losses: 0, goldEarned: 0 },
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
    units: [],
    projectiles: [],
    abilities: [],
    outcome: null,
    nextId: 1,
  };
}
