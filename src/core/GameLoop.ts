/**
 * Fixed-timestep game loop driven by `requestAnimationFrame`.
 *
 * The simulation always advances in equal steps (`stepSeconds`), regardless of
 * the display's refresh rate, while rendering happens once per animation frame.
 * A fixed step makes the game behave identically on a 60 Hz phone and a 144 Hz
 * monitor and keeps the simulation deterministic.
 *
 * `timeScale` implements pause (0), normal speed (1) and fast-forward (2+)
 * without the simulation having to know about any of them.
 */
export interface GameLoopCallbacks {
  /** Advance the simulation by exactly `stepSeconds`. */
  update(stepSeconds: number): void;
  /** Draw the current state. `frameSeconds` is real time since the last frame. */
  render(frameSeconds: number): void;
}

export class GameLoop {
  /** Simulation speed multiplier. 0 pauses the simulation but keeps rendering. */
  timeScale = 1;

  private accumulator = 0;
  private lastTime = 0;
  private frameHandle = 0;
  private running = false;

  constructor(
    private readonly callbacks: GameLoopCallbacks,
    /** Length of one simulation step in seconds. */
    readonly stepSeconds = 1 / 60,
    /**
     * Upper bound on simulated steps per frame. If the tab stalls (or the
     * device is too slow) the game slows down instead of freezing while it
     * tries to catch up — the classic "spiral of death".
     */
    private readonly maxStepsPerFrame = 8,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frameHandle = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameHandle);
  }

  private readonly frame = (now: number): void => {
    if (!this.running) return;
    // Clamp the frame time so a background tab does not produce a huge jump.
    const frameSeconds = Math.min((now - this.lastTime) / 1000, 0.25);
    this.lastTime = now;

    this.accumulator += frameSeconds * this.timeScale;
    let steps = 0;
    while (this.accumulator >= this.stepSeconds && steps < this.maxStepsPerFrame) {
      this.callbacks.update(this.stepSeconds);
      this.accumulator -= this.stepSeconds;
      steps++;
    }
    if (steps === this.maxStepsPerFrame) this.accumulator = 0;

    this.callbacks.render(frameSeconds);
    this.frameHandle = requestAnimationFrame(this.frame);
  };
}
