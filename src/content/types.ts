/**
 * Content definition types.
 *
 * Everything the game *contains* — buildings, units, turrets, projectiles and
 * eras — is described by plain data objects of these types. The simulation
 * reads the data; it never hard-codes a specific unit or era. Adding content
 * therefore means adding data (plus a drawing function), not touching game logic.
 *
 * Conventions
 * - Distances are in world units, times in seconds, speeds in world units/second.
 * - `id`s are globally unique per kind and are what everything else refers to.
 * - Art is looked up by the same id (see `src/render/art.ts`), unless a
 *   definition names another `sprite`.
 *
 * See docs/CONTENT-GUIDE.md for step-by-step recipes.
 */

/** Reward handed out when a unit is killed. */
export interface Bounty {
  /** Gold given to the side that scored the kill. */
  gold: number;
  /** Experience given to the side that scored the kill. */
  xp: number;
}

/** Fields shared by every way of dealing damage. */
interface AttackBase {
  /** Damage dealt per hit. */
  damage: number;
  /**
   * Maximum gap between attacker and target (edge to edge) at which the
   * attack can start.
   */
  range: number;
  /** Seconds between the start of two consecutive attacks. */
  cooldown: number;
  /**
   * Seconds from the start of the attack animation until the hit lands (melee)
   * or the projectile leaves (ranged). Must be shorter than `cooldown`.
   */
  windup: number;
}

/** Hits the target directly after the windup. */
export interface MeleeAttackDef extends AttackBase {
  kind: 'melee';
  /**
   * Sweeping blow: every other enemy unit within this distance of the target
   * is hit too. Makes a unit strong against tightly packed crowds.
   */
  cleave?: number;
}

/** Launches a projectile after the windup. */
export interface RangedAttackDef extends AttackBase {
  kind: 'ranged';
  /** Id of the {@link ProjectileDef} to launch. */
  projectile: string;
}

export type AttackDef = MeleeAttackDef | RangedAttackDef;

/** A unit that walks down the lane and fights. Units are produced by buildings. */
export interface UnitDef {
  id: string;
  /** Display name. */
  name: string;
  /** Short flavour/role text for the UI. */
  description: string;
  maxHp: number;
  /** Walking speed. */
  speed: number;
  /** Half of the unit's width along the lane: how close enemies can get to its centre. */
  radius: number;
  /** Height of the body: decides where projectiles hit it and where its health bar floats. */
  height: number;
  attack: AttackDef;
  bounty: Bounty;
  /**
   * Hovers `altitude` above the ground. Flying units are out of reach of melee
   * attacks: only ranged units and turrets can hurt them.
   */
  flying?: { altitude: number };
  /**
   * Skirmisher: attacks on the move instead of standing still, and keeps
   * advancing until it is `follow` behind the foremost ally standing between
   * it and its target. Without such an ally it stops at its attack range like
   * everyone else.
   */
  skirmish?: { follow: number };
  /**
   * Id of a unit that takes this unit's place when it dies — a rider who
   * survives the fall of his mount, say. It inherits position and level.
   */
  leaves?: string;
  /** Art id. Defaults to `id`. */
  sprite?: string;
}

/**
 * A one-off improvement of a building, bought on top of its levels: from then
 * on the building sends out a better-equipped variant of its unit.
 *
 * The variant is an ordinary {@link UnitDef} with its own art, so equipment can
 * change anything about a unit — numbers, behaviour and looks.
 */
export interface EquipmentDef {
  name: string;
  /** What it does, in a few words — this goes on the purchase button. */
  effect: string;
  /** The full explanation. */
  description: string;
  cost: number;
  /** Id of the {@link UnitDef} the building produces once equipped. */
  unit: string;
}

/**
 * A production building in a side's camp. Every wave, each building sends out
 * `count` units of the type it produces — this is the only way units enter the
 * battle.
 */
export interface BuildingDef {
  id: string;
  name: string;
  description: string;
  /** Gold price of constructing the building. */
  cost: number;
  /** Id of the {@link UnitDef} this building produces. */
  unit: string;
  /** Units sent out per wave. Defaults to 1. */
  count?: number;
  /** The building's special upgrade, if it has one. */
  equipment?: EquipmentDef;
  /** Art id. Defaults to `id`. */
  sprite?: string;
}

/**
 * A defensive weapon: one that is bought and mounted in a slot on the base, or
 * one that comes with an era's built-in defences (`EraDef.baseTower`,
 * `EraDef.outpost`).
 */
export interface TurretDef {
  id: string;
  name: string;
  description: string;
  /** Purchase price. Built-in weapons cannot be bought and cost nothing. */
  cost: number;
  damage: number;
  /** Reach, measured from the front edge of the structure it stands on. */
  range: number;
  /** Seconds between shots. */
  cooldown: number;
  /** Id of the {@link ProjectileDef} to launch. */
  projectile: string;
  /**
   * Fraction of a unit's gold bounty that is paid when this weapon kills it.
   * Defaults to 1. Built-in defences pay less: they hold the line, but an army
   * earns more.
   */
  bountyShare?: number;
  /** Art id. Defaults to `id`. */
  sprite?: string;
}

/** Something that flies from an attacker to its target. */
export interface ProjectileDef {
  id: string;
  /** Horizontal travel speed. */
  speed: number;
  /**
   * Height of the flight arc as a fraction of the travelled distance
   * (0 = straight line, 0.25 = lobbed).
   */
  arc: number;
  /**
   * If set, the impact also damages every enemy unit within this distance of
   * the landing point.
   */
  splashRadius?: number;
  /** Art id. Defaults to `id`. */
  sprite?: string;
}

/** A technological age: what a side can build and how its base looks. */
export interface EraDef {
  id: string;
  name: string;
  /** Hit points of the base while in this era. */
  baseHp: number;
  /** Ids of the buildings that can be constructed, in button order. */
  buildings: readonly string[];
  /** Ids of the turrets that can be bought, in button order. */
  turrets: readonly string[];
  /** Id of the {@link TurretDef} that stands on the base from the start. Not for sale. */
  baseTower?: string;
  /**
   * The outpost each side starts with: a wall with `hp` hit points that blocks
   * the lane until it is broken, and the {@link TurretDef} of the tower behind
   * it. The tower falls with the wall.
   */
  outpost?: { hp: number; tower: string };
  /**
   * Experience needed to advance to the next era. Ignored for the last era in
   * the progression.
   */
  evolveXp: number;
  /** Art id of the base. Defaults to `id`. */
  baseSprite?: string;
  /** Art id of the outpost. Defaults to `id`. */
  outpostSprite?: string;
  /** Art id of the battlefield backdrop. Defaults to `id`. */
  background?: string;
}

/**
 * A self-contained bundle of content, normally one era. Bundles are merged into
 * a {@link ContentDb} by `createContentDb`.
 */
export interface ContentPack {
  /** Eras in progression order. */
  eras?: readonly EraDef[];
  buildings?: readonly BuildingDef[];
  units?: readonly UnitDef[];
  turrets?: readonly TurretDef[];
  projectiles?: readonly ProjectileDef[];
}
