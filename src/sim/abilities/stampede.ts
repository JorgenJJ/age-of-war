import { damageTarget } from '../combat';
import type { Team } from '../types';
import { directionOf, opponentOf } from '../types';
import type { ActiveAbility, World } from '../world';
import type { AbilityEffect } from './index';

/** Configuration of a stampede-style ability. */
export interface StampedeParams {
  /** Damage dealt once to every enemy unit the herd runs over. */
  damage: number;
  /** Speed of the herd. */
  speed: number;
  /** Length of the herd along the lane. */
  length: number;
}

/** Runtime state, also read by the renderer to draw the herd. */
export interface StampedeState {
  /** Position of the herd's leading edge. */
  frontX: number;
  /** Where the herd stops (the front of the enemy base). */
  endX: number;
  /** Ids of the units that have already been trampled. */
  trampled: Set<number>;
}

/**
 * A herd that charges from behind the caster's base to the enemy base and
 * damages every enemy unit it passes exactly once. Bases are not harmed.
 */
export const stampedeEffect: AbilityEffect<StampedeParams, StampedeState> = {
  start(world: World, team: Team): StampedeState {
    const own = world.sides[team].base;
    const enemy = world.sides[opponentOf(team)].base;
    return {
      frontX: own.x - directionOf(team) * world.config.baseHalfWidth,
      endX: enemy.frontX,
      trampled: new Set(),
    };
  },

  update(world: World, active: ActiveAbility<StampedeState>, dt: number): boolean {
    const params = active.def.params as StampedeParams;
    const state = active.state;
    const dir = directionOf(active.team);
    state.frontX += params.speed * dt * dir;

    for (const unit of world.units) {
      if (unit.team === active.team || unit.state === 'dying') continue;
      if (state.trampled.has(unit.id)) continue;
      const behindFront = (state.frontX - unit.x) * dir;
      if (behindFront >= 0 && behindFront <= params.length) {
        state.trampled.add(unit.id);
        damageTarget(world, unit, params.damage, active.team);
      }
    }

    // Done when the tail of the herd has reached the enemy base.
    return (state.frontX - state.endX) * dir >= params.length;
  },
};
