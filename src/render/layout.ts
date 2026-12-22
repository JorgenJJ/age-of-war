import { clamp } from '@/core/math';

/**
 * Screen layout of the battlefield, in world units.
 *
 * The battlefield occupies the upper part of the screen in both orientations,
 * so the canvas can be anything from a wide strip (phone in landscape) to
 * nearly square (phone held upright). Three rules decide the zoom:
 *
 * - Aim for a view that is `VIEW_HEIGHT` world units tall.
 * - Always show a reasonable length of lane: at least `minViewWidth()` world
 *   units, which grows with the width of the canvas. Narrow (portrait) screens
 *   therefore see a shorter stretch with bigger figures, wide screens see more
 *   of the field. Any extra height simply becomes more sky.
 * - Never show more than the whole world; on extremely wide screens the game
 *   zooms in instead.
 */

/** Height of the visible area in world units on wide (landscape phone) screens. */
export const VIEW_HEIGHT = 290;

/** The least length of lane, in world units, that a canvas of the given CSS width shows. */
export function minViewWidth(cssWidth: number): number {
  return clamp(cssWidth * 1.2, 460, 760);
}

/** Thickness of the strip of ground below the horizon line. */
export const GROUND_DEPTH = 60;

/**
 * Depth rows: units and camp buildings stand in rows that are drawn further
 * down the screen the closer they are to the viewer. `rowDepth(row)` is the
 * distance below the horizon line; rows may be fractional (see `BASE_ROW`).
 */
const ROW_SPACING = 13;
export function rowDepth(row: number): number {
  return 6 + (row + 0.5) * ROW_SPACING;
}

/** Upper bound for the canvas backing-store scale; saves fill-rate on 3x phones. */
export const MAX_PIXEL_RATIO = 2;
