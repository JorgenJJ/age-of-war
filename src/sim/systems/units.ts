import { damageTarget, fireProjectile } from '../combat';
import { attackSwingDuration, canReach, findTargetFor, livingUnits } from '../queries';
import type { System } from '../System';
import { directionOf, TEAMS } from '../types';
import type { Target, Unit, World } from '../world';

/**
 * Slack when deciding whether a target is in range. A unit walks up to exactly
 * its attack range, and rounding can leave it a hair's breadth short; without
 * this it would then stand there forever, too close to walk and too far to hit.
 */
const REACH_TOLERANCE = 0.01;

/** How fast a unit that has lost its mount drops to the ground, in world units per second. */
const FALL_SPEED = 85;

/**
 * Unit behaviour: march towards the enemy and fight.
 *
 * The rules are intentionally simple and identical for every unit; what makes
 * units different is their data (`UnitDef`):
 *
 * 1. Find the closest enemy the unit can reach (unit or base).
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
 *
 * Two traits bend these rules:
 * - *Flying* units cannot be reached by melee attacks, so melee units simply
 *   walk on underneath them.
 * - *Skirmishers* attack on the move and close up behind the allies in front
 *   of them instead of hanging back at maximum range (see {@link skirmishRoom}).
 */
export const unitSystem: System = {
  name: 'units',
  update(world, dt) {
    // Everybody acts on the world as it was when the step began: first all
    // units decide (and nobody moves or dies), then all moves are made, and
    // finally all blows of this step land — including those of units that are
    // struck down by a blow in the same step. This makes the outcome
    // independent of the order units happen to be stored in, so neither side
    // of a mirror match has an edge.
    const moves: { unit: Unit; step: number }[] = [];
    const strikes: Unit[] = [];

    for (const team of TEAMS) {
      const units = livingUnits(world, team);
      // Marching pace per wave: the slowest unit still alive.
      const pace = new Map<number, number>();
      for (const unit of units) {
        pace.set(unit.wave, Math.min(pace.get(unit.wave) ?? Infinity, unit.def.speed));
      }
      for (const unit of units) {
        const { step, strikes: delivers } = decide(world, unit, pace.get(unit.wave) ?? 0, dt);
        if (step > 0) moves.push({ unit, step });
        if (delivers) strikes.push(unit);
      }
    }

    for (const { unit, step } of moves) {
      unit.x += step * directionOf(unit.team);
      unit.walked += step;
    }
    for (const unit of strikes) deliverAttack(world, unit);
  },
};

/**
 * Advances one unit's timers and works out what it does this step: how far it
 * walks and whether its attack lands. Only the unit's own state is changed
 * here — positions and health of everybody stay as they were (see above).
 */
function decide(
  world: World,
  unit: Unit,
  pace: number,
  dt: number,
): { step: number; strikes: boolean } {
  const attack = unit.def.attack;
  unit.cooldown = Math.max(0, unit.cooldown - dt);
  unit.moving = false;

  // --- Dropping to the ground (a rider whose mount was shot down). ---
  const restAltitude = unit.def.flying?.altitude ?? 0;
  if (unit.altitude > restAltitude) {
    unit.altitude = Math.max(restAltitude, unit.altitude - FALL_SPEED * dt);
    unit.state = 'idle';
    return { step: 0, strikes: false };
  }

  // --- Mid-swing: the hit lands `windup` seconds in. ---
  let swinging = false;
  let strikes = false;
  if (unit.attackTime >= 0) {
    unit.attackTime += dt;
    if (!unit.attackDelivered && unit.attackTime >= attack.windup) {
      unit.attackDelivered = true;
      strikes = true;
    }
    if (unit.attackTime < attackSwingDuration(unit.def)) swinging = true;
    else unit.attackTime = -1;
  }
  // Ordinary units are rooted until the swing ends; skirmishers keep going.
  if (swinging && !unit.def.skirmish) {
    unit.state = 'attack';
    return { step: 0, strikes };
  }

  const { target, gap } = findTargetFor(world, unit);
  const inRange = gap <= attack.range + REACH_TOLERANCE;

  if (inRange && !swinging && unit.cooldown <= 0) {
    unit.attackTime = 0;
    unit.attackDelivered = false;
    unit.cooldown = attack.cooldown;
    swinging = true;
  }

  // --- Advance at the wave's pace, as far as the rules allow. ---
  let room = inRange ? 0 : gap - attack.range;
  if (unit.def.skirmish) {
    room = Math.max(room, skirmishRoom(world, unit, target, gap, unit.def.skirmish.follow));
  }
  const step = Math.max(0, Math.min(pace * dt, room));
  unit.moving = step > 0;
  unit.state = swinging ? 'attack' : unit.moving ? 'walk' : 'idle';
  return { step, strikes };
}

/**
 * How much further a skirmisher may advance: until there is a gap of `follow`
 * between it and the foremost ally on the ground between it and its target —
 * close enough to keep hitting whatever comes next when its target falls, and
 * still covered by that ally. Zero when nobody stands in front of it.
 */
function skirmishRoom(
  world: World,
  unit: Unit,
  target: Target,
  gap: number,
  follow: number,
): number {
  const dir = directionOf(unit.team);
  const own = unit.x * dir;
  const limit = (target.kind === 'unit' ? target.x : target.frontX) * dir;
  // Rear edge of the foremost ally in front.
  let leadPosition = -Infinity;
  let leadRear = -Infinity;
  for (const ally of world.units) {
    if (ally === unit || ally.team !== unit.team || ally.state === 'dying') continue;
    if (ally.def.flying) continue; // Nobody takes cover behind a flyer.
    const position = ally.x * dir;
    if (position > own && position < limit && position > leadPosition) {
      leadPosition = position;
      leadRear = position - ally.def.radius;
    }
  }
  if (leadPosition === -Infinity) return 0;
  // Never crowd the target itself, whatever the ally in front is doing.
  return Math.max(0, Math.min(leadRear - follow - unit.def.radius - own, gap - follow));
}

/**
 * The moment of impact: hit the current target or launch a projectile at it.
 * The attacker itself may have been struck down a moment ago in the same step;
 * its blow still lands.
 */
function deliverAttack(world: World, unit: Unit): void {
  const attack = unit.def.attack;
  const { target, gap } = findTargetFor(world, unit);
  // The original target may have died or moved out of reach during the
  // windup. A little tolerance avoids frustrating near misses.
  if (gap > attack.range * 1.25 + 4) return;

  if (attack.kind === 'melee') {
    const damage = attack.damage * unit.power;
    if (attack.cleave !== undefined && target.kind === 'unit') {
      // Collect first: damaging a unit may kill it and change who is alive.
      const swept = livingUnits(world, target.team).filter(
        (other) =>
          other !== target &&
          canReach(attack, other) &&
          Math.abs(other.x - target.x) <= attack.cleave!,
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
      fromHeight: unit.altitude + unit.def.height * 0.85,
      fromRow: unit.row,
      target,
    });
  }
}
