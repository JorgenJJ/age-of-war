import type { BuildingDef, TurretDef, UnitDef } from '@/content/types';
import type { ArtLibrary, Ctx } from './art';
import { TEAM_PALETTES } from './art';
import { MAX_PIXEL_RATIO } from './layout';

/**
 * Button icons for the HUD. Icons are not separate assets: they are rendered
 * from the very same art functions that draw the game, so a new unit gets its
 * button picture for free and the two can never drift apart.
 */

function createIconCanvas(size: number, draw: (ctx: Ctx) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  canvas.width = Math.round(size * ratio);
  canvas.height = Math.round(size * ratio);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  canvas.className = 'icon';
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(ratio, ratio);
    draw(ctx);
  }
  return canvas;
}

/** A unit standing idle, scaled to fit the icon. */
export function unitIcon(art: ArtLibrary, def: UnitDef, size: number): HTMLCanvasElement {
  return createIconCanvas(size, (ctx) => {
    // Leave room for weapons (or wings) that stick out beyond the body.
    const scale = Math.min((size * 0.9) / (def.height + 6), (size * 0.92) / (def.radius * 2 + 26));
    // Ground units stand on the bottom edge; flying ones hover in the middle.
    ctx.translate(size / 2 - 3 * scale, def.flying ? size * 0.5 + 15 * scale : size * 0.94);
    ctx.scale(scale, scale);
    art.unit(def.sprite ?? def.id).draw(ctx, {
      state: 'idle',
      moving: false,
      altitude: 0,
      walk: 0,
      attack: 0,
      attackHitAt: 0.5,
      death: 0,
      time: 0,
      palette: TEAM_PALETTES.player,
    });
  });
}

/** A production building, scaled to fit the icon. */
export function buildingIcon(art: ArtLibrary, def: BuildingDef, size: number): HTMLCanvasElement {
  return createIconCanvas(size, (ctx) => {
    const scale = size / 54;
    ctx.translate(size / 2, size * 0.92);
    ctx.scale(scale, scale);
    art.building(def.sprite ?? def.id)(ctx, {
      level: 1,
      equipped: false,
      time: 0,
      palette: TEAM_PALETTES.player,
    });
  });
}

/** A loaded turret. */
export function turretIcon(art: ArtLibrary, def: TurretDef, size: number): HTMLCanvasElement {
  return createIconCanvas(size, (ctx) => {
    const scale = size / 40;
    ctx.translate(size / 2 + 2 * scale, size * 0.9);
    ctx.scale(scale, scale);
    art.turret(def.sprite ?? def.id)(ctx, {
      sinceShot: 999,
      reload: 1,
      time: 0,
      palette: TEAM_PALETTES.player,
    });
  });
}
