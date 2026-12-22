import { Registry } from '@/core/Registry';
import type { Team } from '@/sim/types';
import type { ActiveAbility, UnitState, World } from '@/sim/world';

/**
 * The art API: the contract between the renderer and the drawings.
 *
 * All graphics in the game are *procedural*: small functions that draw with the
 * Canvas 2D API. There are no image files, which keeps the download tiny, makes
 * everything resolution independent and lets animation be driven directly by
 * simulation state.
 *
 * The renderer never knows *what* it draws. It looks up a drawing function by
 * the content id (`UnitDef.id` → `ArtPack.units[id]`), prepares the canvas
 * (position, scale, mirroring for the enemy) and passes a *pose* describing the
 * current animation state. To restyle the game, or to switch to sprite sheets
 * later, only these functions need to change.
 *
 * Drawing conventions (all art functions)
 * - Units are world units; +x is the direction the owner faces/attacks, y grows
 *   downwards (canvas convention), so "up" is negative y.
 * - Art is drawn as if it belonged to the player (facing right). The renderer
 *   mirrors it for the enemy.
 * - Use `pose.palette` for team-coloured details so both sides can be told apart.
 * - Functions must leave the canvas state as they found it, apart from styles
 *   (wrap transforms in `ctx.save()` / `ctx.restore()`).
 */

/** Colours that identify a team. */
export interface TeamPalette {
  primary: string;
  dark: string;
  light: string;
}

export const TEAM_PALETTES: Record<Team, TeamPalette> = {
  player: { primary: '#2f7fd6', dark: '#1d4f8c', light: '#8cc2f5' },
  enemy: { primary: '#d6452f', dark: '#8c261d', light: '#f5a08c' },
};

export type Ctx = CanvasRenderingContext2D;

/** Animation state of a unit. Origin: on the ground between the feet. */
export interface UnitPose {
  state: UnitState;
  /**
   * Walk-cycle phase in radians (0..2π, one full cycle = two steps). It advances
   * with the distance actually walked — see {@link UnitArt.strideLength} — so
   * feet never slide over the ground.
   */
  walk: number;
  /** Progress through the attack animation, 0..1 (0 when not attacking). */
  attack: number;
  /** The point within `attack` (0..1) at which the hit lands / projectile leaves. */
  attackHitAt: number;
  /** Progress through the death animation, 0..1 (0 while alive). */
  death: number;
  /**
   * Seconds of animation time, offset per unit; use for idle motion. Note that
   * cached frames (see `UnitSpriteCache`) are always drawn with `time = 0`.
   */
  time: number;
  palette: TeamPalette;
}

/** How a unit looks. */
export interface UnitArt {
  /**
   * Distance in world units the unit covers during one full walk cycle. Match
   * it to the leg swing of the drawing (roughly 4 × the foot's swing amplitude).
   */
  readonly strideLength: number;
  /**
   * How far the drawing may extend from the origin, in world units. Only
   * needed when it reaches beyond the default box derived from the unit's
   * `radius` and `height` (see `UnitSpriteCache`); anything outside is cut off.
   */
  readonly bounds?: SpriteBounds;
  /** Draws the unit. Must depend only on `pose` — the result may be cached. */
  draw(ctx: Ctx, pose: UnitPose): void;
}

/** Extent of a drawing around its origin; all values are positive distances. */
export interface SpriteBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** State of a camp building. Origin: on the ground at the centre of its plot. */
export interface BuildingPose {
  /** Upgrade level, from 1. The renderer adds the level badge itself. */
  level: number;
  time: number;
  palette: TeamPalette;
}

/**
 * How a production building looks. It should fit a plot: roughly 44 world
 * units wide and up to 50 tall, with the entrance towards +x.
 */
export type BuildingArt = (ctx: Ctx, pose: BuildingPose) => void;

/** Animation state of a turret. Origin: centre of the platform it stands on. */
export interface TurretPose {
  /** Seconds since the turret last fired (large when it never has). */
  sinceShot: number;
  /** Fraction of the reload that is complete, 0..1. */
  reload: number;
  time: number;
  palette: TeamPalette;
}
export type TurretArt = (ctx: Ctx, pose: TurretPose) => void;

/** State of a base. Origin: on the ground at the centre of the base. */
export interface BasePose {
  /** Remaining health, 0..1. */
  health: number;
  /**
   * Heights (above ground) of the unlocked turret platforms, and their
   * horizontal offset from the base centre. The base must draw a platform at
   * each of these so turrets have something to stand on.
   */
  platformX: number;
  platformHeights: readonly number[];
  /** Distance from the centre to the front edge of the base. */
  halfWidth: number;
  time: number;
  palette: TeamPalette;
}
export type BaseArt = (ctx: Ctx, pose: BasePose) => void;

/** State of a projectile. Origin: centre of the projectile. */
export interface ProjectilePose {
  /** Direction of travel in radians (0 = forwards, negative = upwards). */
  angle: number;
  /** Seconds since launch; use for spinning. */
  time: number;
}
export type ProjectileArt = (ctx: Ctx, pose: ProjectilePose) => void;

/** What part of the world is visible, in world units. */
export interface ViewInfo {
  /** World x of the left edge of the screen. */
  cameraX: number;
  width: number;
  height: number;
  /** Screen y (in world units from the top of the view) of the ground line. */
  groundY: number;
  worldWidth: number;
  /** Seconds of real time, for ambient animation (clouds, smoke). */
  time: number;
}

/**
 * A battlefield backdrop. `draw` is called before the camera transform is
 * applied: (0,0) is the top-left of the screen and the function is responsible
 * for its own parallax, using `view.cameraX`.
 */
export interface BackgroundArt {
  draw(ctx: Ctx, view: ViewInfo): void;
}

/** Visuals of a special ability. */
export interface AbilityArt {
  /** Button icon, drawn inside a box of `size` × `size` with the origin at its top-left. */
  icon(ctx: Ctx, size: number): void;
  /**
   * In-world visuals while the ability is active. Called with the camera
   * transform applied: x is world x and `groundY` is the y of the ground line.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- state is typed by the effect
  draw(ctx: Ctx, active: ActiveAbility<any>, world: World, groundY: number, time: number): void;
}

/** A bundle of drawings, normally everything for one era. Keys are art ids. */
export interface ArtPack {
  units?: Record<string, UnitArt>;
  buildings?: Record<string, BuildingArt>;
  turrets?: Record<string, TurretArt>;
  bases?: Record<string, BaseArt>;
  projectiles?: Record<string, ProjectileArt>;
  backgrounds?: Record<string, BackgroundArt>;
  abilities?: Record<string, AbilityArt>;
}

/**
 * All drawings known to the renderer, merged from art packs.
 *
 * Lookups never fail: if content has no drawing yet, a loud magenta placeholder
 * is used and a warning is logged once. That way new content can be play-tested
 * before its art exists.
 */
export class ArtLibrary {
  private readonly units = new Registry<UnitArt>('unit art');
  private readonly buildings = new Registry<BuildingArt>('building art');
  private readonly turrets = new Registry<TurretArt>('turret art');
  private readonly bases = new Registry<BaseArt>('base art');
  private readonly projectiles = new Registry<ProjectileArt>('projectile art');
  private readonly backgrounds = new Registry<BackgroundArt>('background art');
  private readonly abilities = new Registry<AbilityArt>('ability art');
  private readonly warned = new Set<string>();

  constructor(packs: readonly ArtPack[]) {
    for (const pack of packs) {
      this.units.registerAll(pack.units ?? {});
      this.buildings.registerAll(pack.buildings ?? {});
      this.turrets.registerAll(pack.turrets ?? {});
      this.bases.registerAll(pack.bases ?? {});
      this.projectiles.registerAll(pack.projectiles ?? {});
      this.backgrounds.registerAll(pack.backgrounds ?? {});
      this.abilities.registerAll(pack.abilities ?? {});
    }
  }

  unit(id: string): UnitArt {
    return this.units.find(id) ?? this.missing('unit', id, PLACEHOLDER_UNIT);
  }

  building(id: string): BuildingArt {
    return this.buildings.find(id) ?? this.missing('building', id, PLACEHOLDER_BUILDING);
  }

  turret(id: string): TurretArt {
    return this.turrets.find(id) ?? this.missing('turret', id, PLACEHOLDER_SMALL);
  }

  base(id: string): BaseArt {
    return this.bases.find(id) ?? this.missing('base', id, PLACEHOLDER_BASE);
  }

  projectile(id: string): ProjectileArt {
    return this.projectiles.find(id) ?? this.missing('projectile', id, PLACEHOLDER_DOT);
  }

  background(id: string): BackgroundArt {
    return this.backgrounds.find(id) ?? this.missing('background', id, PLACEHOLDER_BACKGROUND);
  }

  ability(id: string): AbilityArt {
    return this.abilities.find(id) ?? this.missing('ability', id, PLACEHOLDER_ABILITY);
  }

  private missing<T>(kind: string, id: string, fallback: T): T {
    const key = `${kind}:${id}`;
    if (!this.warned.has(key)) {
      this.warned.add(key);
      console.warn(`No ${kind} art registered for "${id}" — drawing a placeholder.`);
    }
    return fallback;
  }
}

const MAGENTA = '#ff2bd6';

const PLACEHOLDER_UNIT: UnitArt = {
  strideLength: 26,
  draw(ctx) {
    ctx.fillStyle = MAGENTA;
    ctx.fillRect(-8, -34, 16, 34);
  },
};
const PLACEHOLDER_BUILDING: BuildingArt = (ctx) => {
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(-18, -30, 36, 30);
};

const PLACEHOLDER_SMALL: TurretArt = (ctx) => {
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(-10, -18, 20, 18);
};
const PLACEHOLDER_BASE: BaseArt = (ctx, pose) => {
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(-pose.halfWidth, -90, pose.halfWidth * 2, 90);
};
const PLACEHOLDER_DOT: ProjectileArt = (ctx) => {
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(-3, -3, 6, 6);
};
const PLACEHOLDER_BACKGROUND: BackgroundArt = {
  draw(ctx, view) {
    ctx.fillStyle = '#444';
    ctx.fillRect(0, 0, view.width, view.groundY);
    ctx.fillStyle = '#666';
    ctx.fillRect(0, view.groundY, view.width, view.height - view.groundY);
  },
};
const PLACEHOLDER_ABILITY: AbilityArt = {
  icon(ctx, size) {
    ctx.fillStyle = MAGENTA;
    ctx.fillRect(size * 0.2, size * 0.2, size * 0.6, size * 0.6);
  },
  draw() {},
};
