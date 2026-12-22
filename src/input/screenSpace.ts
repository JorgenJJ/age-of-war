/**
 * Screen space versus app space.
 *
 * Normally the two are the same. But when the player forces an orientation
 * that the device cannot be locked to, the whole app is drawn rotated a
 * quarter turn (see `ui/OrientationController.ts`). Pointer events still arrive
 * in screen coordinates, so anything that measures *horizontal* movement or
 * position — panning the camera, pointing at the minimap — must ask here which
 * way "horizontal" currently runs on the screen.
 */

let rotated = false;

/** Tells input code that the app is drawn rotated a quarter turn clockwise (or no longer is). */
export function setAppRotated(value: boolean): void {
  rotated = value;
}

/** Position of a pointer along the app's horizontal axis, in CSS pixels. Only differences are meaningful. */
export function horizontalOf(event: { clientX: number; clientY: number }): number {
  return rotated ? event.clientY : event.clientX;
}

/** How far along an element's width a pointer is, 0..1 (unclamped), or `null` for an empty element. */
export function horizontalFraction(
  event: { clientX: number; clientY: number },
  element: Element,
): number | null {
  const rect = element.getBoundingClientRect();
  // A rotated element's bounding box is turned too: its width lies along the screen's y axis.
  const start = rotated ? rect.top : rect.left;
  const length = rotated ? rect.height : rect.width;
  return length === 0 ? null : (horizontalOf(event) - start) / length;
}
