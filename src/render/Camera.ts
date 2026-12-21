import { clamp } from '@/core/math';

/**
 * Horizontal scrolling camera. `x` is the world coordinate at the left edge of
 * the screen. The camera can never show anything outside the world.
 */
export class Camera {
  x = 0;
  /** Visible width in world units; set by the renderer on resize. */
  viewWidth = 1;
  worldWidth = 1;

  /** Scrolls by a distance in world units. */
  panBy(distance: number): void {
    this.x += distance;
    this.clamp();
  }

  /** Centres the view on a world position. */
  centerOn(worldX: number): void {
    this.x = worldX - this.viewWidth / 2;
    this.clamp();
  }

  clamp(): void {
    this.x = clamp(this.x, 0, Math.max(0, this.worldWidth - this.viewWidth));
  }

  /** 0..1 position of the view within the scrollable range (for scroll indicators). */
  get progress(): number {
    const range = this.worldWidth - this.viewWidth;
    return range <= 0 ? 0 : this.x / range;
  }
}
