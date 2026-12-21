import type { System } from '../System';
import { TEAMS } from '../types';

/** Passive income and ability cooldowns: everything that simply ticks with time. */
export const economySystem: System = {
  name: 'economy',
  update(world, dt) {
    for (const team of TEAMS) {
      const side = world.sides[team];
      const income = world.config.passiveGoldPerSecond * dt;
      side.gold += income;
      side.stats.goldEarned += income;
      side.abilityCooldown = Math.max(0, side.abilityCooldown - dt);
    }
  },
};
