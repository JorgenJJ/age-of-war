import { createAiSystem } from '@/ai/AiController';
import type { AiDifficulty } from '@/ai/profiles';
import { AI_PROFILES } from '@/ai/profiles';
import type { ContentDb } from '@/content/ContentDb';
import { Simulation } from '@/sim/Simulation';
import type { World } from '@/sim/world';

export interface GameSessionOptions {
  content: ContentDb;
  /** Strength of the computer opponent. */
  difficulty: AiDifficulty;
  /**
   * Demo mode: the computer also plays the player's side. Used for the
   * animated battle behind the main menu.
   */
  demo?: boolean;
  seed?: number;
}

/**
 * One match from start to finish: a simulation wired up with its controllers.
 *
 * This is where "who plays which side" is decided. A human side simply has no
 * controller system — its commands come from the HUD. New game modes (two
 * humans on one device, scripted campaigns, online play) would be new ways of
 * assembling a session, not changes to the simulation.
 */
export class GameSession {
  readonly simulation: Simulation;
  readonly demo: boolean;

  constructor(options: GameSessionOptions) {
    this.demo = options.demo ?? false;
    const controllers = [createAiSystem('enemy', AI_PROFILES[options.difficulty])];
    if (this.demo) controllers.push(createAiSystem('player', AI_PROFILES[options.difficulty]));

    this.simulation = new Simulation({
      content: options.content,
      seed: options.seed ?? Math.floor(Math.random() * 2 ** 31),
      controllers,
    });
  }

  get world(): World {
    return this.simulation.world;
  }
}
