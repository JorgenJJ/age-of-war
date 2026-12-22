import { damageTarget, fireProjectile } from '../combat';
import { attackSwingDuration, findTargetFor, livingUnits } from '../queries';
import type { System } from '../System';
import { directionOf, TEAMS } from '../types';
import type { Unit, World } from '../world';

/**
 * Unit behaviour: march towards the enemy and fight.
 *
 * The rules are intentionally simple and identical for every unit; what makes
 * units different is their data (`UnitDef`):
 *
 * 1. Find the closest enemy (unit or base).
 * 2. If it is within attack range, stand still and attack whenever the
 *    cooldown allows.
 * 3. Otherwise walk forward, but never closer to the target than the attack
 *    range.
 *
 * Friendly units do not block each other, so a whole army can engage at once:
 * the melee units gather at the enemy's front and the ranged units stop
 * behind them. A wave marches at the pace of its slowest living member, which
 * keeps it together — and keeps the formation it left the camp in.
 *
 * An attack is a short animation ("swing"): the damage is dealt `windup`
 * seconds in, and the unit cannot move until the swing ends.
 */
export const unitSystem: System = {
  name: 'units',
  update(world, dt) {
    // Whoever moves first reaches attack range a step later than the other
    // side, so the order alternates to keep mirror matches fair.
    const order = world.tick % 2 === 0 ? TEAMS : [...TEAMS].reverse();
    for (const team of order) {
      const units = livingUnits(world, team);

      // Marching pace per wave: the slowest unit still alive.
      const pace = new Map<number, number>();
      for (const unit of units) {
        pace.set(unit.wave, Math.min(pace.get(unit.wave) ?? Infinity, unit.def.speed));
      }
      for (const unit of units) updateUnit(world, unit, pace.get(unit.wave) ?? unit.def.speed, dt);
    }
  },
};

function updateUnit(world: World, unit: Unit, pace: number, dt: number): void {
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

  // --- Out of range: advance at the wave's pace, as far as the range allows. ---
  const step = Math.min(pace * dt, gap - attack.range);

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
    const damage = attack.damage * unit.power;
    if (attack.cleave !== undefined && target.kind === 'unit') {
      // Collect first: damaging a unit may kill it and change who is alive.
      const swept = livingUnits(world, target.team).filter(
        (other) => other !== target && Math.abs(other.x - target.x) <= attack.cleave!,
      );
      for (const other of swept) damageTarget(world, other, damage, unit.team);
    }
    damageTarget(world, target, damage, unit.team);
  } else {
    fireProjectile(world, {
      def: world.content.projectiles.get(attack.projectile),
      team: unit.team,
      damage: attack.damage * unit.power,
      fromX: unit.x + directionOf(unit.team) * unit.def.radius * 0.5,
      fromHeight: unit.def.height * 0.85,
      fromRow: unit.row,
      target,
    });
  }
}
