import type { Camera } from '@/render/Camera';
import { horizontalOf } from './screenSpace';

/** Camera scroll speed for keyboard panning, in world units per second. */
const KEY_PAN_SPEED = 520;

/**
 * Lets the player look around the battlefield: drag with a finger or the mouse,
 * scroll with the wheel/trackpad, or hold the arrow keys (or A/D).
 *
 * Dragging keeps a little momentum after release, which makes swiping across a
 * long battlefield on a phone feel natural.
 */
export class CameraInput {
  private dragging = false;
  private lastX = 0;
  /** Camera velocity in world units per second (momentum after a drag). */
  private velocity = 0;
  private lastMoveTime = 0;
  private readonly keys = new Set<string>();
  private readonly abort = new AbortController();

  constructor(
    private readonly element: HTMLElement,
    private readonly camera: Camera,
    /** Current zoom, supplied by the renderer. */
    private readonly worldUnitsPerPixel: () => number,
    /** Called whenever the player moves the view by hand. */
    private readonly onUserPan: () => void = () => {},
  ) {
    const options = { signal: this.abort.signal };
    element.addEventListener('pointerdown', this.onPointerDown, options);
    element.addEventListener('pointermove', this.onPointerMove, options);
    element.addEventListener('pointerup', this.onPointerUp, options);
    element.addEventListener('pointercancel', this.onPointerUp, options);
    element.addEventListener('wheel', this.onWheel, { ...options, passive: false });
    window.addEventListener('keydown', this.onKeyDown, options);
    window.addEventListener('keyup', this.onKeyUp, options);
    window.addEventListener('blur', () => this.keys.clear(), options);
  }

  /** Applies keyboard panning and drag momentum. Call once per frame. */
  update(frameSeconds: number): void {
    let direction = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('a')) direction -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('d')) direction += 1;
    if (direction !== 0) {
      this.onUserPan();
      this.velocity = 0;
      this.camera.panBy(direction * KEY_PAN_SPEED * frameSeconds);
    }

    if (!this.dragging && Math.abs(this.velocity) > 5) {
      this.camera.panBy(this.velocity * frameSeconds);
      this.velocity *= Math.pow(0.004, frameSeconds); // Friction.
    }
  }

  destroy(): void {
    this.abort.abort();
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.dragging = true;
    this.lastX = horizontalOf(event);
    this.velocity = 0;
    this.lastMoveTime = event.timeStamp;
    this.element.setPointerCapture(event.pointerId);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging) return;
    const position = horizontalOf(event);
    const distance = (this.lastX - position) * this.worldUnitsPerPixel();
    const elapsed = Math.max(1, event.timeStamp - this.lastMoveTime) / 1000;
    if (distance !== 0) this.onUserPan();
    this.camera.panBy(distance);
    // Smooth the measured speed so one jittery event does not fling the camera.
    this.velocity = this.velocity * 0.6 + (distance / elapsed) * 0.4;
    this.lastX = position;
    this.lastMoveTime = event.timeStamp;
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    this.dragging = false;
    // No fling if the finger rested before lifting.
    if (event.timeStamp - this.lastMoveTime > 80) this.velocity = 0;
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    this.velocity = 0;
    this.onUserPan();
    this.camera.panBy(delta * this.worldUnitsPerPixel());
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    this.keys.add(event.key);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key);
  };
}
