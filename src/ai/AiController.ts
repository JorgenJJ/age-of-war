import type { BuildingDef } from '@/content/types';
import {
  buildBuilding,
  buyTurret,
  buyTurretSlot,
  evolve,
  sellBuilding,
  upgradeBuilding,
  useAbility,
} from '@/sim/commands';
import {
  buildingRefund,
  currentEra,
  livingUnits,
  nextTurretSlotCost,
  plotColumn,
  plotRow,
  upgradeCost,
} from '@/sim/queries';
import type { System } from '@/sim/System';
import type { Team } from '@/sim/types';
import { directionOf, opponentOf } from '@/sim/types';
import type { Building, Side, World } from '@/sim/world';
import type { AiProfile } from './profiles';

/** The next thing the AI has decided to buy and is saving up for. */
type Plan =
  | { kind: 'building'; def: BuildingDef; cost: number; replacePlot?: number }
  | { kind: 'upgrade'; plot: number; cost: number }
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
 * 2. Follow a one-item *plan*: pick something to buy (weighted random, among
 *    what can be afforded within the profile's patience), save until it is
 *    affordable, buy it, pick the next item.
 *
 * Buildings are placed with the wave formation in mind (melee in front, ranged
 * behind) when the profile says so. Existing buildings are upgraded now and
 * then, and once the camp is full that — or replacing a cheap building with a
 * more expensive one — is where the gold goes.
 *
 * It reads all options from the current era, so new eras, buildings and
 * turrets are picked up automatically.
 */
export function createAiSystem(team: Team, profile: AiProfile): System {
  let thinkTimer = 0.5;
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

function choosePlan(world: World, side: Side, profile: AiProfile): Plan | null {
  const era = currentEra(world, side);
  const options: { item: Plan; weight: number }[] = [];
  const hasFreePlot = side.buildings.includes(null);

  // With a full camp, the cheapest un-upgraded building may be replaced by a better one.
  const cheapest = hasFreePlot ? undefined : cheapestBuilding(side);

  for (const id of era.buildings) {
    const def = world.content.buildings.get(id);
    const weight = Math.pow(def.cost, profile.costBias);
    if (hasFreePlot) {
      options.push({ item: { kind: 'building', def, cost: def.cost }, weight });
    } else if (cheapest && def.cost > cheapest.def.cost) {
      const cost = def.cost - buildingRefund(world, cheapest.building);
      options.push({
        item: { kind: 'building', def, cost, replacePlot: cheapest.plot },
        weight,
      });
    }
  }

  // Upgrades compete with new buildings on the same terms: weight by price.
  side.buildings.forEach((building, plot) => {
    const cost = building ? upgradeCost(world, building) : undefined;
    if (cost === undefined) return;
    const weight = Math.pow(cost, profile.costBias) * (hasFreePlot ? 0.35 : 1);
    options.push({ item: { kind: 'upgrade', plot, cost }, weight });
  });

  // Scale defence interest so that it is comparable to the summed building weights.
  const buildingWeight = options.reduce((sum, option) => sum + option.weight, 0);
  const defenceWeight =
    (buildingWeight || Math.pow(100, profile.costBias)) * profile.turretInterest;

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

  // Do not plan for something that takes too long to save up for — unless
  // everything does, in which case the cheapest option is the plan.
  const income = world.config.passiveGoldPerSecond * profile.incomeMultiplier;
  const budget = side.gold + income * profile.patience;
  const withinReach = options.filter((option) => option.item.cost <= budget);
  if (withinReach.length === 0) {
    options.sort((a, b) => a.item.cost - b.item.cost);
    return options[0]?.item ?? null;
  }
  return world.rng.weighted(withinReach) ?? null;
}

/** Carries out the plan if possible. Returns true when the plan is finished. */
function tryExecute(world: World, side: Side, plan: Plan, profile: AiProfile): boolean {
  if (side.gold < plan.cost) return false;
  switch (plan.kind) {
    case 'building': {
      if (plan.replacePlot !== undefined) sellBuilding(world, side.team, plan.replacePlot);
      const plot = plan.replacePlot ?? choosePlot(world, side, plan.def, profile);
      // If the purchase is refused the plan is dropped and a new one is made.
      buildBuilding(world, side.team, plan.def.id, plot);
      return true;
    }
    case 'upgrade':
      upgradeBuilding(world, side.team, plan.plot);
      return true;
    case 'turret':
      buyTurret(world, side.team, plan.id);
      return true;
    case 'slot':
      buyTurretSlot(world, side.team);
      return true;
  }
}

/**
 * Picks a plot for a new building. Within each camp row, column 0 leads the
 * file — so a smart AI puts ranged units as far back as possible and
 * everything else as far forward as possible, spreading over the rows.
 * Without `smartFormation`, any free plot will do.
 */
function choosePlot(
  world: World,
  side: Side,
  def: BuildingDef,
  profile: AiProfile,
): number | undefined {
  const free: number[] = [];
  side.buildings.forEach((building, plot) => {
    if (!building) free.push(plot);
  });
  if (free.length === 0) return undefined;
  if (!profile.smartFormation) return world.rng.pick(free);

  const ranged = world.content.units.get(def.unit).attack.kind === 'ranged';
  const rowLoad = (plot: number): number => {
    const row = plotRow(world, plot);
    return side.buildings.filter((b, index) => b && plotRow(world, index) === row).length;
  };
  // Best column first (front for melee, back for ranged), then the emptiest row.
  free.sort((a, b) => {
    const byColumn = plotColumn(world, a) - plotColumn(world, b);
    return (ranged ? -byColumn : byColumn) || rowLoad(a) - rowLoad(b) || a - b;
  });
  return free[0];
}

/** The cheapest level-1 building: the one a full camp can best afford to lose. */
function cheapestBuilding(
  side: Side,
): { plot: number; def: BuildingDef; building: Building } | undefined {
  let best: { plot: number; def: BuildingDef; building: Building } | undefined;
  side.buildings.forEach((building, plot) => {
    if (building && building.level === 1 && (!best || building.def.cost < best.def.cost)) {
      best = { plot, def: building.def, building };
    }
  });
  return best;
}

/** Distance of a point on the lane from the front of the side's own base. */
function distanceFromBase(side: Side, x: number): number {
  return (x - side.base.frontX) * directionOf(side.team);
}
