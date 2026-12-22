import { setAppRotated } from '@/input/screenSpace';

/** `auto` follows the device; the others hold the game in that orientation. */
export type OrientationChoice = 'auto' | 'portrait' | 'landscape';

export const ORIENTATION_CHOICES: readonly OrientationChoice[] = ['auto', 'portrait', 'landscape'];

/** Shape of the app when it is boxed in on a desktop window (width : height of a phone). */
const PHONE_ASPECT = 9 / 16;

/** How long a screen-lock request gets to take effect before the fallback is used, in ms. */
const LOCK_GRACE_MS = 350;

/**
 * Holds the game in the orientation the player chose in the menu, whatever the
 * device is doing.
 *
 * Browsers differ a lot in what they allow here, so there are three ways to
 * get there, tried in this order:
 *
 * 1. **Lock the screen** (`screen.orientation.lock`). The real thing — but only
 *    Android grants it, and mostly only to installed or full-screen apps.
 *    Success is judged by the window actually turning, not by the answer.
 * 2. **Rotate the app.** On touch devices where locking is refused (iPhones,
 *    or a phone with auto-rotate switched off), the whole app is drawn turned
 *    a quarter turn and the player turns the phone. Input code learns about it
 *    through `input/screenSpace.ts`.
 * 3. **Box the app in.** On a desktop a sideways game would be silly, so there
 *    the app just takes the *shape* asked for, centred in the window.
 *
 * Whenever the window already has the chosen orientation, nothing is done.
 * The styles follow the size of the app element itself (CSS container
 * queries, see main.css), not the window, which is what makes 2 and 3 possible.
 */
export class OrientationController {
  private choice: OrientationChoice = 'auto';
  /** Until this time (ms, `performance.now`) a lock request gets to answer before the fallback is used. */
  private waitUntil = 0;

  constructor(private readonly root: HTMLElement) {
    window.addEventListener('resize', () => this.layout());
  }

  /** Switches to another choice. Safe to call repeatedly. */
  set(choice: OrientationChoice): void {
    this.choice = choice;
    this.waitUntil = 0;
    // `lock` is missing from some browsers and from TypeScript's DOM types.
    const orientation = screen.orientation as
      (ScreenOrientation & { lock?: (type: string) => Promise<void> }) | undefined;

    if (choice === 'auto' || !orientation?.lock) {
      try {
        orientation?.unlock();
      } catch {
        // Nothing was locked, or unlocking is not supported: either is fine.
      }
      this.layout();
      return;
    }

    // A granted lock turns the window, which fires `resize` and so a layout
    // that finds nothing left to do. The answer itself cannot be trusted —
    // some browsers say yes and do nothing — so the fallback is applied
    // whenever the window still has the wrong shape after a short wait. The
    // wait only avoids a flash of the rotated layout before a real lock.
    this.waitUntil = performance.now() + LOCK_GRACE_MS;
    const settle = (): void => {
      if (this.choice !== choice) return;
      this.waitUntil = 0;
      this.layout();
    };
    orientation.lock(choice).catch(settle);
    setTimeout(settle, LOCK_GRACE_MS);
  }

  /** Fits the app element to the window according to the current choice. */
  private layout(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const actual: OrientationChoice = width >= height ? 'landscape' : 'portrait';
    const style = this.root.style;

    const reset = (): void => {
      style.cssText = '';
      this.root.classList.remove('is-rotated');
      setAppRotated(false);
    };

    if (this.choice === 'auto' || this.choice === actual) {
      reset();
      return;
    }
    if (performance.now() < this.waitUntil) return;

    if (matchMedia('(pointer: coarse)').matches) {
      // Rotate: the app is as wide as the window is tall, turned clockwise
      // about its top-left corner and pushed back into view.
      reset();
      style.inset = 'auto';
      style.left = '0';
      style.top = '0';
      style.width = `${height}px`;
      style.height = `${width}px`;
      style.transformOrigin = '0 0';
      style.transform = `translateX(${width}px) rotate(90deg)`;
      this.root.classList.add('is-rotated');
      setAppRotated(true);
      return;
    }

    // Box in: full height and phone-shaped for portrait, full width and a
    // wide strip for landscape.
    reset();
    const boxWidth =
      this.choice === 'portrait' ? Math.min(width, Math.round(height * PHONE_ASPECT)) : width;
    const boxHeight =
      this.choice === 'portrait' ? height : Math.min(height, Math.round(width * PHONE_ASPECT));
    style.inset = 'auto';
    style.left = `${Math.round((width - boxWidth) / 2)}px`;
    style.top = `${Math.round((height - boxHeight) / 2)}px`;
    style.width = `${boxWidth}px`;
    style.height = `${boxHeight}px`;
  }
}
