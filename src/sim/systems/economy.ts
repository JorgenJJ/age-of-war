import type { System } from '../System';
import { TEAMS } from '../types';

/** Passive income: gold that simply trickles in with time. */
export const economySystem: System = {
  name: 'economy',
  update(world, dt) {
    for (const team of TEAMS) {
      const side = world.sides[team];
      const income = world.config.passiveGoldPerSecond * dt;
      side.gold += income;
      side.stats.goldEarned += income;
    }
  },
};
