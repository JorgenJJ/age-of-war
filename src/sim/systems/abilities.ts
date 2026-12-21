import { abilityEffects } from '../abilities';
import type { System } from '../System';

/** Runs active special abilities and removes them once their effect reports it is done. */
export const abilitySystem: System = {
  name: 'abilities',
  update(world, dt) {
    if (world.abilities.length === 0) return;
    world.abilities = world.abilities.filter((active) => {
      active.elapsed += dt;
      const finished = abilityEffects.get(active.def.effect).update(world, active, dt);
      return !finished;
    });
  },
};
