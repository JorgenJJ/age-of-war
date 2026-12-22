import type { UnitDef } from '@/content/types';
import type { Team } from '@/sim/types';
import type { Ctx, SpriteBounds, UnitArt, UnitPose } from './art';

/** Number of cached frames per walk cycle and per attack animation. */
const WALK_FRAMES = 12;
const ATTACK_FRAMES = 10;
/** Coarser steps for units that move and attack at once, where the two multiply. */
const COMBINED_WALK_FRAMES = 6;
const COMBINED_ATTACK_FRAMES = 6;

/** Upper bound for cached resolution (pixels per world unit); limits memory on big screens. */
const MAX_RESOLUTION = 3.5;

/** Safety valve: if the cache ever grows beyond this, start over. */
const MAX_FRAMES = 800;

interface Frame {
  canvas: HTMLCanvasElement;
  bounds: SpriteBounds;
}

/**
 * Turns the procedural unit drawings into cached bitmaps.
 *
 * Drawing a unit from scratch means dozens of vector paths. That is fine for a
 * handful of units, but a big battle would redo thousands of paths every frame
 * — too much for low-end phones. Instead, each distinct animation frame is
 * drawn *once* into a small off-screen canvas and afterwards just copied to the
 * screen, which is about the cheapest thing a canvas can do.
 *
 * Animation is quantised to a fixed number of frames per walk cycle and per
 * attack, so a unit type needs only a few dozen bitmaps per team. Frames are
 * created lazily, the first time they are needed.
 *
 * Deaths and falls are drawn directly instead: they are short and rare, and
 * they move far outside the normal sprite box.
 *
 * Art functions do not need to know about any of this; the cache simply calls
 * them with a quantised pose.
 */
export class UnitSpriteCache {
  private readonly frames = new Map<string, Frame>();
  private resolution = 2;

  /**
   * Sets the bitmap resolution in device pixels per world unit. Call when the
   * canvas scale changes; existing frames are discarded so sprites stay sharp.
   */
  setResolution(pixelsPerUnit: number): void {
    const resolution = Math.min(MAX_RESOLUTION, Math.max(0.5, pixelsPerUnit));
    if (Math.abs(resolution - this.resolution) < 0.01) return;
    this.resolution = resolution;
    this.frames.clear();
  }

  /**
   * Draws a unit at the current origin of `ctx`, facing +x, from the cache.
   *
   * @param artId - cache namespace for this art (the art id).
   * @param pose - the exact pose; it is quantised to the nearest cached frame.
   */
  draw(ctx: Ctx, art: UnitArt, artId: string, def: UnitDef, team: Team, pose: UnitPose): void {
    if (pose.state === 'dying') {
      art.draw(ctx, pose);
      return;
    }

    const quantised = quantise(pose);
    const key = `${artId}|${team}|${quantised.key}`;
    let frame = this.frames.get(key);
    if (!frame) {
      if (this.frames.size >= MAX_FRAMES) this.frames.clear();
      frame = this.renderFrame(art, def, quantised.pose);
      this.frames.set(key, frame);
    }

    const { bounds, canvas } = frame;
    ctx.drawImage(
      canvas,
      -bounds.left,
      -bounds.top,
      bounds.left + bounds.right,
      bounds.top + bounds.bottom,
    );
  }

  private renderFrame(art: UnitArt, def: UnitDef, pose: UnitPose): Frame {
    const bounds = art.bounds ?? defaultBounds(def);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((bounds.left + bounds.right) * this.resolution);
    canvas.height = Math.ceil((bounds.top + bounds.bottom) * this.resolution);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(this.resolution, this.resolution);
      ctx.translate(bounds.left, bounds.top);
      art.draw(ctx, pose);
    }
    return { canvas, bounds };
  }
}

/**
 * A generous box around a unit: room behind for a tail or weapon butt, room in
 * front for a thrusting weapon, room above for raised arms.
 */
function defaultBounds(def: UnitDef): SpriteBounds {
  return {
    left: def.radius + 18,
    right: def.radius + 36,
    top: def.height + 20,
    bottom: 9,
  };
}

/** Snaps a pose to the nearest cached animation frame. */
function quantise(pose: UnitPose): { key: string; pose: UnitPose } {
  const base = { ...pose, time: 0, death: 0 };
  const walkFrame = (frames: number): { index: number; walk: number } => {
    const turn = pose.walk / (Math.PI * 2);
    const index = Math.round((turn - Math.floor(turn)) * frames) % frames;
    return { index, walk: (index / frames) * Math.PI * 2 };
  };
  // Frame 0 of an attack must still count as "attacking" for the art, hence the tiny minimum.
  const attackFrame = (frames: number): { index: number; attack: number } => {
    const index = Math.round(pose.attack * (frames - 1));
    return { index, attack: Math.max(0.001, index / (frames - 1)) };
  };

  if (pose.state === 'attack') {
    if (pose.moving) {
      const a = attackFrame(COMBINED_ATTACK_FRAMES);
      const w = walkFrame(COMBINED_WALK_FRAMES);
      return { key: `a${a.index}w${w.index}`, pose: { ...base, walk: w.walk, attack: a.attack } };
    }
    const a = attackFrame(ATTACK_FRAMES);
    return { key: `a${a.index}`, pose: { ...base, walk: 0, attack: a.attack } };
  }
  if (pose.moving) {
    const w = walkFrame(WALK_FRAMES);
    return { key: `w${w.index}`, pose: { ...base, walk: w.walk, attack: 0 } };
  }
  return { key: 'i', pose: { ...base, state: 'idle', walk: 0, attack: 0 } };
}
