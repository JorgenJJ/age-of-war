/**
 * Screen layout of the battlefield, in world units.
 *
 * The canvas is scaled so that the view is `VIEW_HEIGHT` world units tall —
 * that is what a wide phone in landscape gets. Two rules keep other screens
 * fair and good-looking:
 *
 * - At least `MIN_VIEW_WIDTH` of the lane is always visible. On less elongated
 *   screens (tablets, desktop windows) the game zooms out to guarantee this,
 *   and the extra height simply becomes more sky.
 * - The view never shows more than the whole world; on extremely wide screens
 *   the game zooms in instead.
 */

/** Height of the visible area in world units on wide (phone-like) screens. */
export const VIEW_HEIGHT = 290;

/** Minimum length of lane that must be visible, in world units. */
export const MIN_VIEW_WIDTH = 760;

/** Thickness of the strip of ground below the line units walk on. */
export const GROUND_DEPTH = 44;

/** Upper bound for the canvas backing-store scale; saves fill-rate on 3x phones. */
export const MAX_PIXEL_RATIO = 2;
