import type { System } from './System';
import { abilitySystem } from './systems/abilities';
import { cleanupSystem } from './systems/cleanup';
import { economySystem } from './systems/economy';
import { projectileSystem } from './systems/projectiles';
import { turretSystem } from './systems/turrets';
import { unitSystem } from './systems/units';
import { waveSystem } from './systems/waves';
import type { CreateWorldOptions, World } from './world';
import { createWorld } from './world';

/**
 * The built-in game logic, in execution order. Order matters: income first,
 * then the waves leaving the bases, then everybody acts, and finally the dead
 * are cleared away.
 */
export function defaultSystems(): System[] {
  return [
    economySystem,
    waveSystem,
    unitSystem,
    turretSystem,
    projectileSystem,
    abilitySystem,
    cleanupSystem,
  ];
}

export interface SimulationOptions extends CreateWorldOptions {
  /** Replaces the default system list entirely (advanced; mostly for tests). */
  systems?: System[];
  /**
   * Systems that run *before* the default ones each step. This is where
   * controllers such as the AI opponent are plugged in.
   */
  controllers?: System[];
}

/**
 * A running match: the {@link World} plus the systems that advance it.
 *
 * The simulation is completely headless — it has no idea about canvases, DOM or
 * time of day. Callers decide when to `step` it (the game loop in the browser,
 * a plain `for` loop in tests).
 */
export class Simulation {
  readonly world: World;
  private readonly systems: System[];

  constructor(options: SimulationOptions) {
    this.world = createWorld(options);
    this.systems = [...(options.controllers ?? []), ...(options.systems ?? defaultSystems())];
  }

  /** Advances the match by `dt` seconds. Does nothing once the match is decided. */
  step(dt: number): void {
    const world = this.world;
    if (world.outcome) return;
    world.tick++;
    world.time += dt;
    for (const system of this.systems) {
      system.update(world, dt);
      if (world.outcome) return;
    }
  }

  /** Convenience for tests and tools: runs `seconds` of game time in fixed steps. */
  run(seconds: number, dt = 1 / 60): void {
    const steps = Math.round(seconds / dt);
    for (let i = 0; i < steps && !this.world.outcome; i++) this.step(dt);
  }
}
