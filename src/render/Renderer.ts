import { clamp } from '@/core/math';
import { projectilePosition } from '@/sim/combat';
import { attackSwingDuration, plotRow, plotX, producedUnit } from '@/sim/queries';
import { directionOf, TEAMS } from '@/sim/types';
import type { Base, Building, Outpost, Side, Turret, Unit, World } from '@/sim/world';
import { BASE_ROW } from '@/sim/world';
import type { ArtLibrary, Ctx, OutpostArt, OutpostPose, UnitPose, ViewInfo } from './art';
import { TEAM_PALETTES } from './art';
import { Camera } from './Camera';
import { Effects } from './Effects';
import { UnitSpriteCache } from './UnitSpriteCache';
import { GROUND_DEPTH, MAX_PIXEL_RATIO, minViewWidth, rowDepth, VIEW_HEIGHT } from './layout';

/**
 * Draws a {@link World} onto a canvas.
 *
 * The renderer is a pure *view*: it reads the world and never changes it. It
 * owns everything that is presentation only — the camera, canvas scaling,
 * draw order, health bars and cosmetic effects — and delegates the actual
 * pictures to the {@link ArtLibrary}.
 *
 * Draw order (back to front): backdrop, bases with turrets, outpost towers,
 * camp buildings, units and outpost walls (far rows first), projectiles,
 * effects, health bars.
 *
 * Depth: the ground is a strip below the horizon line, and things stand in
 * *rows* on it (`rowDepth` in layout.ts) — a unit's row comes from the camp
 * row of the building that produced it. Rows are purely visual; they spread
 * an army out so that it reads as a crowd rather than a pile.
 */
export class Renderer {
  readonly camera = new Camera();
  readonly effects = new Effects();
  /**
   * Draw units from cached bitmaps (fast, the default) or straight from the
   * art functions (handy while working on art: no stale frames).
   */
  useSpriteCache = true;
  /** A plot in the player's camp to mark on the field (the HUD's selection), or null. */
  highlightedPlot: number | null = null;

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
    const fitMinWidth = cssWidth / Math.min(minViewWidth(cssWidth), worldWidth);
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
    for (const team of TEAMS) this.drawOutpostTower(world, world.sides[team], groundY);
    for (const team of TEAMS) this.drawCamp(world, world.sides[team], groundY);
    this.drawGround(world, groundY);
    this.drawProjectiles(world, groundY);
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
    ctx.translate(base.x, groundY + rowDepth(BASE_ROW));
    ctx.scale(directionOf(side.team), 1);
    this.art.base(era.baseSprite ?? era.id)(ctx, {
      health: base.hp / base.maxHp,
      platformX: mount.x,
      platformHeights: base.turrets.map((_, slot) => mount.baseHeight + slot * mount.spacing),
      halfWidth: world.config.baseHalfWidth,
      tower: base.tower ? world.config.baseTowerMount : undefined,
      time: this.time,
      palette,
    });

    if (base.tower) {
      const towerMount = world.config.baseTowerMount;
      this.drawTurret(base.tower, towerMount.x, towerMount.height, side);
    }

    base.turrets.forEach((turret, slot) => {
      if (turret) this.drawTurret(turret, mount.x, mount.baseHeight + slot * mount.spacing, side);
    });
    ctx.restore();
  }

  /** Draws a weapon at a point in the local space of the structure it stands on. */
  private drawTurret(turret: Turret, x: number, height: number, side: Side): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, -height);
    this.art.turret(turret.def.sprite ?? turret.def.id)(ctx, {
      sinceShot: turret.sinceShot,
      reload: 1 - clamp(turret.cooldown / turret.def.cooldown, 0, 1),
      time: this.time,
      palette: TEAM_PALETTES[side.team],
    });
    ctx.restore();
  }

  private outpostPose(world: World, outpost: Outpost): OutpostPose {
    const config = world.config.outpost;
    return {
      health: clamp(outpost.hp / outpost.maxHp, 0, 1),
      halfWidth: config.halfWidth,
      towerX: config.tower.x,
      towerHeight: config.tower.height,
      time: this.time,
      palette: TEAM_PALETTES[outpost.team],
    };
  }

  private outpostArt(world: World, side: Side): OutpostArt {
    const era = world.content.eras.get(side.eraId);
    return this.art.outpost(era.outpostSprite ?? era.id);
  }

  /** The guard tower of an outpost, with its weapon while the wall stands. */
  private drawOutpostTower(world: World, side: Side, groundY: number): void {
    const outpost = side.outpost;
    if (!outpost || !this.isVisible(outpost.x, 90)) return;
    const ctx = this.ctx;
    const pose = this.outpostPose(world, outpost);
    ctx.save();
    ctx.translate(outpost.x, groundY + rowDepth(BASE_ROW));
    ctx.scale(directionOf(side.team), 1);
    this.outpostArt(world, side).tower(ctx, pose);
    if (outpost.hp > 0) this.drawTurret(outpost.tower, pose.towerX, pose.towerHeight, side);
    ctx.restore();
  }

  /** The camp behind a base: every plot, with its building if it has one. */
  private drawCamp(world: World, side: Side, groundY: number): void {
    const ctx = this.ctx;
    const dir = directionOf(side.team);
    const palette = TEAM_PALETTES[side.team];
    // Buildings hop briefly when a wave leaves.
    const sinceLaunch = world.wave.sinceLaunch;
    const hop = sinceLaunch < 0.5 ? Math.sin((sinceLaunch / 0.5) * Math.PI) : 0;

    // Plots are stored row by row, far row first — which is also back to front.
    side.buildings.forEach((building, plot) => {
      const x = plotX(world, side.base, plot);
      if (!this.isVisible(x, 40)) return;
      const y = groundY + rowDepth(plotRow(world, plot));

      // The plot itself: a patch of trodden earth.
      ctx.fillStyle = 'rgba(70, 48, 26, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y, 21, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (side.team === 'player' && plot === this.highlightedPlot) {
        const pulse = 0.55 + Math.sin(this.time * 5) * 0.25;
        ctx.strokeStyle = `rgba(255, 226, 120, ${pulse})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(x, y, 23, 6.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (!building) return;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(dir, 1 + hop * 0.08);
      this.art.building(building.def.sprite ?? building.def.id)(ctx, {
        level: building.level,
        equipped: building.equipped,
        time: this.time + plot,
        palette,
      });
      ctx.restore();
      if (building.level > 1) this.drawLevelBadge(x + dir * 16, y - 6, building.level);
      if (building.equipped) this.drawEquipmentBadge(world, building, x - dir * 16, y - 6);
    });
  }

  /** Marks an equipped building with a small picture of the unit it now sends out. */
  private drawEquipmentBadge(world: World, building: Building, x: number, y: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#3a2610';
    ctx.beginPath();
    ctx.arc(x, y, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e9d9b0';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();

    const def = producedUnit(world, building);
    const artId = def.sprite ?? def.id;
    const span = Math.max(def.height + 8, def.radius * 2 + 22);
    const scale = 10.5 / span;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x - 1, y + (def.flying ? 0.5 : 5.2));
    ctx.scale(scale, scale);
    this.art.unit(artId).draw(ctx, { ...ICON_POSE, palette: TEAM_PALETTES.player });
    ctx.restore();
  }

  private drawLevelBadge(x: number, y: number, level: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#3a2610';
    ctx.beginPath();
    ctx.arc(x, y, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2b632';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2610';
    ctx.font = '700 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(level), x, y + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  /**
   * Everything that stands on the ground strip and can hide, or be hidden by,
   * something else there: units and the stretches of the outpost walls. Far
   * things are drawn first, so nearer ones overlap them.
   */
  private drawGround(world: World, groundY: number): void {
    const items: { depth: number; draw: () => void }[] = [];

    for (const unit of world.units) {
      if (!this.isVisible(unit.x, 80)) continue;
      const spot = standingSpot(unit);
      items.push({ depth: spot.depth, draw: () => this.drawUnit(world, unit, spot, groundY) });
    }

    for (const team of TEAMS) {
      const side = world.sides[team];
      const outpost = side.outpost;
      if (!outpost || !this.isVisible(outpost.x, 60)) continue;
      const art = this.outpostArt(world, side);
      const pose = this.outpostPose(world, outpost);
      for (let index = 0; index < WALL_STRETCHES; index++) {
        // The stretches sit between the unit rows, from behind row 0 to in front of the last.
        const depth = rowDepth(index - 0.5);
        items.push({
          depth,
          draw: () => {
            const ctx = this.ctx;
            ctx.save();
            ctx.translate(outpost.x, groundY + depth);
            ctx.scale(directionOf(team), 1);
            // Slanted, so it reads as a wall running across the lane and not as a pillar.
            ctx.translate(((WALL_STRETCHES - 1) / 2 - index) * WALL_SLANT, 0);
            art.wall(ctx, { ...pose, index, count: WALL_STRETCHES });
            ctx.restore();
          },
        });
      }
    }

    items.sort((a, b) => a.depth - b.depth);
    for (const item of items) item.draw();
  }

  private drawUnit(
    world: World,
    unit: Unit,
    spot: { x: number; depth: number },
    groundY: number,
  ): void {
    const ctx = this.ctx;
    const swing = attackSwingDuration(unit.def);
    const artId = unit.def.sprite ?? unit.def.id;
    const art = this.art.unit(artId);
    const dying = unit.state === 'dying';
    // Wings beat on time; legs follow the ground actually covered.
    const cycle =
      art.cycleSeconds !== undefined
        ? (this.time + unit.id * 0.37) / art.cycleSeconds
        : unit.walked / art.strideLength;
    const pose: UnitPose = {
      state: unit.state,
      moving: !dying && (unit.moving || art.cycleSeconds !== undefined),
      walk: (cycle % 1) * Math.PI * 2,
      attack: unit.attackTime < 0 ? 0 : clamp(unit.attackTime / swing, 0.001, 1),
      attackHitAt: unit.def.attack.windup / swing,
      death: unit.state === 'dying' ? clamp(unit.deathTime / world.config.deathDuration, 0, 1) : 0,
      time: this.time + unit.id * 0.37,
      altitude: unit.altitude,
      palette: TEAM_PALETTES[unit.team],
    };

    ctx.save();
    ctx.translate(spot.x, groundY + spot.depth);
    if (unit.altitude > 0) {
      // Airborne units cast their shadow on the ground far below them.
      const fade = dying ? 1 - pose.death : 1;
      ctx.fillStyle = `rgba(30, 20, 10, ${0.16 * fade})`;
      ctx.beginPath();
      ctx.ellipse(0, 1, unit.def.radius * 0.9, unit.def.radius * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (unit.level > 1 && !dying) {
      // Veterans from upgraded buildings: a golden ring on the ground...
      ctx.strokeStyle = `rgba(255, 214, 90, ${Math.min(0.9, 0.35 + unit.level * 0.1)})`;
      ctx.lineWidth = Math.min(2.4, 0.8 + unit.level * 0.25);
      ctx.beginPath();
      ctx.ellipse(0, 1, unit.def.radius * 1.05, unit.def.radius * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // ...and a slightly larger figure.
    const size = levelScale(unit.level);
    ctx.translate(0, -unit.altitude);
    ctx.scale(directionOf(unit.team) * size, size);
    // A unit dropping to the ground is a rare, short sight: not worth caching.
    const falling = unit.altitude > 0 && !unit.def.flying;
    if (this.useSpriteCache && !falling) {
      this.unitSprites.draw(ctx, art, artId, unit.def, unit.team, pose);
    } else art.draw(ctx, pose);
    ctx.restore();
  }

  private drawProjectiles(world: World, groundY: number): void {
    const ctx = this.ctx;
    for (const projectile of world.projectiles) {
      const position = projectilePosition(projectile);
      if (!this.isVisible(position.x, 20)) continue;
      const dir = directionOf(projectile.team);
      // Slide between the shooter's and the target's depth row during the flight.
      const t = clamp(projectile.elapsed / projectile.duration, 0, 1);
      const depth = rowDepth(projectile.fromRow + (projectile.toRow - projectile.fromRow) * t);
      ctx.save();
      ctx.translate(position.x, groundY + depth - position.height);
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
      if (unit.state === 'dying' || unit.hp >= unit.maxHp) continue;
      if (!this.isVisible(unit.x, 40)) continue;
      const spot = standingSpot(unit);
      const width = Math.max(14, unit.def.radius * 1.5);
      this.drawBar(
        spot.x - width / 2,
        groundY + spot.depth - unit.altitude - unit.def.height * levelScale(unit.level) - 9,
        width,
        2.6,
        unit.hp / unit.maxHp,
        TEAM_PALETTES[unit.team].primary,
      );
    }
    for (const team of TEAMS) {
      this.drawBaseBar(world, world.sides[team].base, groundY);
      const outpost = world.sides[team].outpost;
      if (outpost && outpost.hp > 0 && this.isVisible(outpost.x, 80)) {
        const width = 40;
        this.drawBar(
          outpost.x - directionOf(team) * 12 - width / 2,
          groundY + rowDepth(BASE_ROW) - world.config.outpost.tower.height - 44,
          width,
          4,
          outpost.hp / outpost.maxHp,
          TEAM_PALETTES[team].primary,
        );
      }
    }
  }

  private drawBaseBar(world: World, base: Base, groundY: number): void {
    if (!this.isVisible(base.x, 100)) return;
    const width = 56;
    const centre = base.x - directionOf(base.team) * 14;
    // Above the rock — or above the tower weapon standing on it.
    const height = base.tower ? world.config.baseTowerMount.height + 46 : 100;
    this.drawBar(
      centre - width / 2,
      groundY + rowDepth(BASE_ROW) - height,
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

/** Number of stretches an outpost wall is drawn in: one behind each unit row, and one in front. */
const WALL_STRETCHES = 4;
/** How far each stretch of wall is shifted along the lane from the one behind it. */
const WALL_SLANT = 7;

/** A unit standing still, as drawn in small pictures of it. */
const ICON_POSE: Omit<UnitPose, 'palette'> = {
  state: 'idle',
  moving: false,
  walk: 0,
  attack: 0,
  attackHitAt: 0.5,
  death: 0,
  time: 0,
  altitude: 0,
};

/** How much larger units from upgraded buildings are drawn. */
function levelScale(level: number): number {
  return 1 + Math.min(level - 1, 6) * 0.05;
}

/**
 * Where a unit is drawn: its lane position and row, nudged by a small, stable
 * per-unit offset. Friendly units may stand on exactly the same spot in the
 * simulation; the nudge keeps them recognisable as individuals.
 */
export function standingSpot(unit: Unit): { x: number; depth: number } {
  const sideways = (((unit.id * 37) % 17) / 16 - 0.5) * unit.def.radius * 1.5;
  const inRow = (((unit.id * 7) % 9) / 8 - 0.5) * 6;
  return { x: unit.x + sideways, depth: rowDepth(unit.row) + inRow };
}
