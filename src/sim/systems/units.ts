import { damageTarget, fireProjectile } from '../combat';
import { attackSwingDuration, findTargetFor, livingUnits } from '../queries';
import type { System } from '../System';
import type { Team } from '../types';
import { directionOf, TEAMS } from '../types';
import type { Unit, World } from '../world';

/**
 * Unit behaviour: march towards the enemy, keep formation, and fight.
 *
 * The rules are intentionally simple and identical for every unit; what makes
 * units different is their data (`UnitDef`):
 *
 * 1. Find the closest enemy (unit or base).
 * 2. If it is within attack range, stand still and attack whenever the
 *    cooldown allows.
 * 3. Otherwise walk forward, but never into the friendly unit ahead and never
 *    closer to the target than the attack range.
 *
 * An attack is a short animation ("swing"): the damage is dealt `windup`
 * seconds in, and the unit cannot move until the swing ends.
 */
export const unitSystem: System = {
  name: 'units',
  update(world, dt) {
    for (const team of TEAMS) updateTeam(world, team, dt);
  },
};

function updateTeam(world: World, team: Team, dt: number): void {
  const dir = directionOf(team);
  // Front-most unit first, so everyone behind reacts to this step's movement.
  const column = livingUnits(world, team).sort((a, b) => (b.x - a.x) * dir);

  let ahead: Unit | undefined;
  for (const unit of column) {
    updateUnit(world, unit, ahead, dt);
    ahead = unit;
  }
}

function updateUnit(world: World, unit: Unit, ahead: Unit | undefined, dt: number): void {
  const attack = unit.def.attack;
  unit.cooldown = Math.max(0, unit.cooldown - dt);

  // --- Mid-swing: finish the attack before doing anything else. ---
  if (unit.attackTime >= 0) {
    unit.attackTime += dt;
    if (!unit.attackDelivered && unit.attackTime >= attack.windup) {
      unit.attackDelivered = true;
      deliverAttack(world, unit);
    }
    if (unit.attackTime < attackSwingDuration(unit.def)) {
      unit.state = 'attack';
      return;
    }
    unit.attackTime = -1;
  }

  const { gap } = findTargetFor(world, unit);

  // --- In range: attack or wait for the cooldown. ---
  if (gap <= attack.range) {
    if (unit.cooldown <= 0) {
      unit.attackTime = 0;
      unit.attackDelivered = false;
      unit.cooldown = attack.cooldown;
      unit.state = 'attack';
    } else {
      unit.state = 'idle';
    }
    return;
  }

  // --- Out of range: advance as far as formation and range allow. ---
  let step = unit.def.speed * dt;
  step = Math.min(step, gap - attack.range);
  if (ahead) {
    const dir = directionOf(unit.team);
    const room =
      (ahead.x - unit.x) * dir - ahead.def.radius - unit.def.radius - world.config.unitSpacing;
    step = Math.min(step, room);
  }

  if (step > 0.001) {
    unit.x += step * directionOf(unit.team);
    unit.walked += step;
    unit.state = 'walk';
  } else {
    unit.state = 'idle';
  }
}

/** The moment of impact: hit the current target or launch a projectile at it. */
function deliverAttack(world: World, unit: Unit): void {
  const attack = unit.def.attack;
  const { target, gap } = findTargetFor(world, unit);
  // The original target may have died or been pushed out of reach during the
  // windup. A little tolerance avoids frustrating near misses.
  if (gap > attack.range * 1.25 + 4) return;

  if (attack.kind === 'melee') {
    damageTarget(world, target, attack.damage, unit.team);
  } else {
    fireProjectile(world, {
      def: world.content.projectiles.get(attack.projectile),
      team: unit.team,
      damage: attack.damage,
      fromX: unit.x + directionOf(unit.team) * unit.def.radius * 0.5,
      fromHeight: unit.def.height * 0.85,
      target,
    });
  }
}
