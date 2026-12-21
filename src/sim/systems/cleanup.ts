import type { System } from '../System';

/** Lets dead units play their death animation, then removes them from the world. */
export const cleanupSystem: System = {
  name: 'cleanup',
  update(world, dt) {
    let anyExpired = false;
    for (const unit of world.units) {
      if (unit.state !== 'dying') continue;
      unit.deathTime += dt;
      if (unit.deathTime >= world.config.deathDuration) anyExpired = true;
    }
    if (anyExpired) {
      world.units = world.units.filter(
        (unit) => unit.state !== 'dying' || unit.deathTime < world.config.deathDuration,
      );
    }
  },
};
