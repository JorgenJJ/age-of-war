import { buyTurret, buyTurretSlot, evolve, trainUnit, useAbility } from '@/sim/commands';
import { currentEra, livingUnits, nextTurretSlotCost } from '@/sim/queries';
import type { System } from '@/sim/System';
import type { Team } from '@/sim/types';
import { directionOf, opponentOf } from '@/sim/types';
import type { Side, World } from '@/sim/world';
import type { AiProfile } from './profiles';

/** The next thing the AI has decided to buy and is saving up for. */
type Plan =
  | { kind: 'unit'; id: string; cost: number }
  | { kind: 'turret'; id: string; cost: number }
  | { kind: 'slot'; cost: number };

/** Enemy units this close to the AI's base count as an emergency. */
const THREAT_DISTANCE = 320;

/**
 * Creates the computer opponent for one team.
 *
 * The AI is an ordinary {@link System} that issues the same commands a human
 * player can (`src/sim/commands.ts`); it has no access to anything else and
 * cannot cheat beyond the income multiplier of its profile.
 *
 * Decision loop (every `thinkInterval` seconds):
 * 1. Evolve if possible, and use the special ability on a worthwhile crowd.
 * 2. Under attack with nobody home? Train the best affordable unit at once.
 * 3. Otherwise follow a one-item *plan*: pick something to buy (weighted
 *    random), save until it is affordable, buy it, pick the next item.
 *
 * It reads all options from the current era, so new eras, units and turrets are
 * picked up automatically.
 */
export function createAiSystem(team: Team, profile: AiProfile): System {
  let thinkTimer = 1;
  let plan: Plan | null = null;

  return {
    name: `ai:${team}`,
    update(world, dt) {
      const side = world.sides[team];

      // Difficulty handicap/bonus, expressed as extra (or missing) passive income.
      const bonus = world.config.passiveGoldPerSecond * (profile.incomeMultiplier - 1) * dt;
      side.gold = Math.max(0, side.gold + bonus);

      thinkTimer -= dt;
      if (thinkTimer > 0) return;
      thinkTimer = world.rng.range(profile.thinkInterval[0], profile.thinkInterval[1]);

      evolve(world, team); // Refused unless enough XP and a next era exists.
      considerAbility(world, side, profile);

      if (respondToThreat(world, side)) {
        plan = null;
        return;
      }

      plan ??= choosePlan(world, side, profile);
      if (plan && tryExecute(world, side, plan, profile)) plan = null;
    },
  };
}

function considerAbility(world: World, side: Side, profile: AiProfile): void {
  if (side.abilityCooldown > 0) return;
  const enemies = livingUnits(world, opponentOf(side.team));
  const threatening = enemies.filter((unit) => distanceFromBase(side, unit.x) < THREAT_DISTANCE);
  if (enemies.length >= profile.abilityMinTargets || threatening.length >= 3) {
    useAbility(world, side.team);
  }
}

/** Returns true when an emergency purchase was made. */
function respondToThreat(world: World, side: Side): boolean {
  const defenders = livingUnits(world, side.team).length + side.queue.length;
  if (defenders > 0) return false;
  const underAttack = livingUnits(world, opponentOf(side.team)).some(
    (unit) => distanceFromBase(side, unit.x) < THREAT_DISTANCE,
  );
  if (!underAttack) return false;

  const affordable = currentEra(world, side)
    .units.map((id) => world.content.units.get(id))
    .filter((def) => def.cost <= side.gold)
    .sort((a, b) => b.cost - a.cost);
  const best = affordable[0];
  return best !== undefined && trainUnit(world, side.team, best.id).ok;
}

function choosePlan(world: World, side: Side, profile: AiProfile): Plan | null {
  const era = currentEra(world, side);
  const options: { item: Plan; weight: number }[] = [];

  for (const id of era.units) {
    const def = world.content.units.get(id);
    options.push({
      item: { kind: 'unit', id, cost: def.cost },
      weight: Math.pow(def.cost, profile.costBias),
    });
  }

  // Scale defence interest so that it is comparable to the summed unit weights.
  const unitWeight = options.reduce((sum, option) => sum + option.weight, 0);
  const defenceWeight = unitWeight * profile.turretInterest;

  if (side.base.turrets.includes(null)) {
    for (const id of era.turrets) {
      const def = world.content.turrets.get(id);
      options.push({
        item: { kind: 'turret', id, cost: def.cost },
        weight: defenceWeight / era.turrets.length,
      });
    }
  } else {
    const slotCost = nextTurretSlotCost(world, side);
    if (slotCost !== undefined) {
      options.push({ item: { kind: 'slot', cost: slotCost }, weight: defenceWeight * 0.5 });
    }
  }

  return world.rng.weighted(options) ?? null;
}

/** Carries out the plan if possible. Returns true when the plan is finished. */
function tryExecute(world: World, side: Side, plan: Plan, profile: AiProfile): boolean {
  if (side.gold < plan.cost) return false;
  switch (plan.kind) {
    case 'unit': {
      const army = livingUnits(world, side.team).length + side.queue.length;
      if (army >= profile.maxArmy) return false;
      return trainUnit(world, side.team, plan.id).ok;
    }
    case 'turret':
      // If the purchase is refused (e.g. the slot was filled meanwhile) drop the plan.
      buyTurret(world, side.team, plan.id);
      return true;
    case 'slot':
      buyTurretSlot(world, side.team);
      return true;
  }
}

/** Distance of a point on the lane from the front of the side's own base. */
function distanceFromBase(side: Side, x: number): number {
  return (x - side.base.frontX) * directionOf(side.team);
}
