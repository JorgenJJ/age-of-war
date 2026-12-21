import { clamp } from '@/core/math';
import { projectilePosition } from '@/sim/combat';
import { attackSwingDuration } from '@/sim/queries';
import { directionOf, TEAMS } from '@/sim/types';
import type { Base, Side, Unit, World } from '@/sim/world';
import type { ArtLibrary, Ctx, UnitPose, ViewInfo } from './art';
import { TEAM_PALETTES } from './art';
import { Camera } from './Camera';
import { Effects } from './Effects';
import { UnitSpriteCache } from './UnitSpriteCache';
import { GROUND_DEPTH, MAX_PIXEL_RATIO, MIN_VIEW_WIDTH, VIEW_HEIGHT } from './layout';

/**
 * Draws a {@link World} onto a canvas.
 *
 * The renderer is a pure *view*: it reads the world and never changes it. It
 * owns everything that is presentation only — the camera, canvas scaling,
 * draw order, health bars and cosmetic effects — and delegates the actual
 * pictures to the {@link ArtLibrary}.
 *
 * Draw order (back to front): backdrop, bases with turrets, units, projectiles,
 * ability visuals, effects, health bars.
 */
export class Renderer {
  readonly camera = new Camera();
  readonly effects = new Effects();
  /**
   * Draw units from cached bitmaps (fast, the default) or straight from the
   * art functions (handy while working on art: no stale frames).
   */
  useSpriteCache = true;

  private readonly unitSprites = new UnitSpriteCache();

  private readonly ctx: Ctx;
  /** CSS pixels per world unit. */
  private scale = 1;
  private pixelRatio = 1;
  private viewWidth = 1;
  private viewHeight = VIEW_HEIGHT;
  /** Seconds of real time, for ambient animation. */
  private time = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly art: ArtLibrary,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not supported on this device.');
    this.ctx = ctx;
  }

  /** World units per CSS pixel — used to convert drag distances into camera movement. */
  get worldUnitsPerPixel(): number {
    return 1 / this.scale;
  }

  /**
   * Fits the canvas to its element. Call on start-up and whenever the layout
   * changes (window resize, orientation change).
   */
  resize(worldWidth: number): void {
    const cssWidth = Math.max(1, this.canvas.clientWidth);
    const cssHeight = Math.max(1, this.canvas.clientHeight);

    // See layout.ts: fit the height, but zoom out until enough of the lane is
    // visible, and never show more than the whole world.
    const fitHeight = cssHeight / VIEW_HEIGHT;
    const fitMinWidth = cssWidth / Math.min(MIN_VIEW_WIDTH, worldWidth);
    this.scale = Math.max(Math.min(fitHeight, fitMinWidth), cssWidth / worldWidth);
    this.viewWidth = cssWidth / this.scale;
    this.viewHeight = cssHeight / this.scale;

    this.pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const width = Math.round(cssWidth * this.pixelRatio);
    const height = Math.round(cssHeight * this.pixelRatio);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    this.unitSprites.setResolution(this.scale * this.pixelRatio);

    this.camera.viewWidth = this.viewWidth;
    this.camera.worldWidth = worldWidth;
    this.camera.clamp();
  }

  render(world: World, frameSeconds: number): void {
    this.time += frameSeconds;
    this.effects.update(frameSeconds);

    const ctx = this.ctx;
    const groundY = this.viewHeight - GROUND_DEPTH;
    const pixelScale = this.scale * this.pixelRatio;
    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);

    const view: ViewInfo = {
      cameraX: this.camera.x,
      width: this.viewWidth,
      height: this.viewHeight,
      groundY,
      worldWidth: world.config.worldWidth,
      time: this.time,
    };
    // The battlefield shows the player's era.
    const playerEra = world.content.eras.get(world.sides.player.eraId);
    this.art.background(playerEra.background ?? playerEra.id).draw(ctx, view);

    ctx.save();
    ctx.translate(-this.camera.x, 0);

    for (const team of TEAMS) this.drawBase(world, world.sides[team], groundY);
    this.drawUnits(world, groundY);
    this.drawProjectiles(world, groundY);
    for (const active of world.abilities) {
      this.art
        .ability(active.def.sprite ?? active.def.id)
        .draw(ctx, active, world, groundY, this.time);
    }
    this.effects.draw(ctx, groundY);
    this.drawHealthBars(world, groundY);

    ctx.restore();
  }

  // --- Layers ----------------------------------------------------------------

  private isVisible(x: number, margin: number): boolean {
    return x > this.camera.x - margin && x < this.camera.x + this.viewWidth + margin;
  }

  private drawBase(world: World, side: Side, groundY: number): void {
    const base = side.base;
    if (!this.isVisible(base.x, 140)) return;
    const ctx = this.ctx;
    const era = world.content.eras.get(side.eraId);
    const palette = TEAM_PALETTES[side.team];
    const mount = world.config.turretMount;

    ctx.save();
    ctx.translate(base.x, groundY);
    ctx.scale(directionOf(side.team), 1);
    this.art.base(era.baseSprite ?? era.id)(ctx, {
      health: base.hp / base.maxHp,
      platformX: mount.x,
      platformHeights: base.turrets.map((_, slot) => mount.baseHeight + slot * mount.spacing),
      halfWidth: world.config.baseHalfWidth,
      time: this.time,
      palette,
    });

    base.turrets.forEach((turret, slot) => {
      if (!turret) return;
      ctx.save();
      ctx.translate(mount.x, -(mount.baseHeight + slot * mount.spacing));
      this.art.turret(turret.def.sprite ?? turret.def.id)(ctx, {
        sinceShot: turret.sinceShot,
        reload: 1 - clamp(turret.cooldown / turret.def.cooldown, 0, 1),
        time: this.time,
        palette,
      });
      ctx.restore();
    });
    ctx.restore();
  }

  private drawUnits(world: World, groundY: number): void {
    const ctx = this.ctx;
    // A small per-unit vertical offset fakes depth and keeps overlapping units readable.
    const visible = world.units
      .filter((unit) => this.isVisible(unit.x, 60))
      .sort((a, b) => laneOffset(a) - laneOffset(b));

    for (const unit of visible) {
      const swing = attackSwingDuration(unit.def);
      const artId = unit.def.sprite ?? unit.def.id;
      const art = this.art.unit(artId);
      const pose: UnitPose = {
        state: unit.state,
        walk: ((unit.walked / art.strideLength) % 1) * Math.PI * 2,
        attack: unit.attackTime < 0 ? 0 : clamp(unit.attackTime / swing, 0.001, 1),
        attackHitAt: unit.def.attack.windup / swing,
        death:
          unit.state === 'dying' ? clamp(unit.deathTime / world.config.deathDuration, 0, 1) : 0,
        time: this.time + unit.id * 0.37,
        palette: TEAM_PALETTES[unit.team],
      };

      ctx.save();
      ctx.translate(unit.x, groundY + laneOffset(unit));
      ctx.scale(directionOf(unit.team), 1);
      if (this.useSpriteCache) this.unitSprites.draw(ctx, art, artId, unit.def, unit.team, pose);
      else art.draw(ctx, pose);
      ctx.restore();
    }
  }

  private drawProjectiles(world: World, groundY: number): void {
    const ctx = this.ctx;
    for (const projectile of world.projectiles) {
      const position = projectilePosition(projectile);
      if (!this.isVisible(position.x, 20)) continue;
      const dir = directionOf(projectile.team);
      ctx.save();
      ctx.translate(position.x, groundY - position.height);
      ctx.scale(dir, 1);
      // The art faces +x; mirror the flight angle along with the picture.
      const angle = dir === 1 ? position.angle : Math.PI - position.angle;
      this.art.projectile(projectile.def.sprite ?? projectile.def.id)(ctx, {
        angle: Math.atan2(Math.sin(angle), Math.cos(angle)),
        time: projectile.elapsed,
      });
      ctx.restore();
    }
  }

  private drawHealthBars(world: World, groundY: number): void {
    for (const unit of world.units) {
      if (unit.state === 'dying' || unit.hp >= unit.def.maxHp) continue;
      if (!this.isVisible(unit.x, 30)) continue;
      const width = Math.max(14, unit.def.radius * 1.5);
      this.drawBar(
        unit.x - width / 2,
        groundY + laneOffset(unit) - unit.def.height - 9,
        width,
        2.6,
        unit.hp / unit.def.maxHp,
        TEAM_PALETTES[unit.team].primary,
      );
    }
    for (const team of TEAMS) this.drawBaseBar(world.sides[team].base, groundY);
  }

  private drawBaseBar(base: Base, groundY: number): void {
    if (!this.isVisible(base.x, 100)) return;
    const width = 56;
    const centre = base.x - directionOf(base.team) * 14;
    this.drawBar(
      centre - width / 2,
      groundY - 100,
      width,
      5,
      base.hp / base.maxHp,
      TEAM_PALETTES[base.team].primary,
    );
  }

  private drawBar(
    x: number,
    y: number,
    width: number,
    height: number,
    fraction: number,
    color: string,
  ): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(30, 20, 12, 0.75)';
    ctx.fillRect(x - 0.8, y - 0.8, width + 1.6, height + 1.6);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width * clamp(fraction, 0, 1), height);
  }
}

/** Stable pseudo-random vertical offset per unit, in world units (-4..4). */
function laneOffset(unit: Unit): number {
  return ((unit.id * 7) % 9) - 4;
}
