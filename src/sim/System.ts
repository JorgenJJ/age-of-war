import type { World } from './world';

/**
 * One slice of game logic that runs every simulation step.
 *
 * The simulation is nothing more than an ordered list of systems. To add a
 * mechanic (say, poison or weather), implement this interface and add it to the
 * list in `Simulation.ts` — no existing system needs to change.
 */
export interface System {
  /** Unique, human readable name (used for debugging and for removing/replacing systems). */
  readonly name: string;
  /** Advances this system's part of the world by `dt` seconds. */
  update(world: World, dt: number): void;
}
