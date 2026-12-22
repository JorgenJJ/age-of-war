import {
  buildingRefund,
  currentEra,
  nextEra,
  nextTurretSlotCost,
  turretRefund,
  upgradeCost,
} from './queries';
import type { Team } from './types';
import type { World } from './world';
import { createTurret } from './world';

/**
 * Commands: the *only* way a commander — human or AI — may influence a match.
 *
 * Every command validates itself against the current world and either applies
 * its effect or returns the reason it was refused. Because the UI and the AI
 * use the very same functions, they are guaranteed to play by the same rules,
 * and a future replay or multiplayer layer only needs to record/transmit
 * commands.
 */

export type CommandFailure =
  | 'game-over'
  | 'unknown-id'
  | 'not-available'
  | 'not-enough-gold'
  | 'no-free-plot'
  | 'invalid-plot'
  | 'max-level'
  | 'no-equipment'
  | 'already-equipped'
  | 'no-free-slot'
  | 'invalid-slot'
  | 'not-enough-xp'
  | 'final-era';

export type CommandResult = { ok: true } | { ok: false; reason: CommandFailure };

const OK: CommandResult = { ok: true };
const fail = (reason: CommandFailure): CommandResult => ({ ok: false, reason });

/**
 * Constructs a production building on a camp plot. Without `plot`, the first
 * empty plot is used. From the next wave on, the building sends out its units.
 */
export function buildBuilding(
  world: World,
  team: Team,
  buildingId: string,
  plot?: number,
): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  const def = world.content.buildings.find(buildingId);
  if (!def) return fail('unknown-id');
  if (!currentEra(world, side).buildings.includes(buildingId)) return fail('not-available');

  const index = plot ?? side.buildings.indexOf(null);
  if (index < 0) return fail('no-free-plot');
  if (index >= side.buildings.length) return fail('invalid-plot');
  if (side.buildings[index]) return fail('no-free-plot');
  if (side.gold < def.cost) return fail('not-enough-gold');

  side.gold -= def.cost;
  side.buildings[index] = { def, level: 1, equipped: false };
  world.events.emit('buildingBuilt', { team, plot: index, def });
  return OK;
}

/** Raises the building on `plot` one level, making the units it sends out stronger. */
export function upgradeBuilding(world: World, team: Team, plot: number): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  const building = side.buildings[plot];
  if (!building) return fail('invalid-plot');
  const cost = upgradeCost(world, building);
  if (cost === undefined) return fail('max-level');
  if (side.gold < cost) return fail('not-enough-gold');

  side.gold -= cost;
  building.level++;
  world.events.emit('buildingUpgraded', { team, plot, def: building.def, level: building.level });
  return OK;
}

/**
 * Buys the equipment of the building on `plot`: from the next wave on, it sends
 * out the equipped variant of its unit.
 */
export function equipBuilding(world: World, team: Team, plot: number): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  const building = side.buildings[plot];
  if (!building) return fail('invalid-plot');
  const equipment = building.def.equipment;
  if (!equipment) return fail('no-equipment');
  if (building.equipped) return fail('already-equipped');
  if (side.gold < equipment.cost) return fail('not-enough-gold');

  side.gold -= equipment.cost;
  building.equipped = true;
  world.events.emit('buildingEquipped', { team, plot, def: building.def, equipment });
  return OK;
}

/** Demolishes the building on `plot` and refunds part of what was spent on it. */
export function sellBuilding(world: World, team: Team, plot: number): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  const building = side.buildings[plot];
  if (!building) return fail('invalid-plot');

  const refund = buildingRefund(world, building);
  side.gold += refund;
  side.buildings[plot] = null;
  world.events.emit('buildingSold', { team, plot, def: building.def, refund });
  return OK;
}

/**
 * Buys a turret and mounts it in `slot`, or in the first empty slot when no
 * slot is given.
 */
export function buyTurret(
  world: World,
  team: Team,
  turretId: string,
  slot?: number,
): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  const def = world.content.turrets.find(turretId);
  if (!def) return fail('unknown-id');
  if (!currentEra(world, side).turrets.includes(turretId)) return fail('not-available');

  const turrets = side.base.turrets;
  const index = slot ?? turrets.indexOf(null);
  if (index < 0) return fail('no-free-slot');
  if (index >= turrets.length) return fail('invalid-slot');
  if (turrets[index]) return fail('no-free-slot');
  if (side.gold < def.cost) return fail('not-enough-gold');

  side.gold -= def.cost;
  turrets[index] = createTurret(def);
  world.events.emit('turretBought', { team, slot: index, def });
  return OK;
}

/** Removes the turret in `slot` and refunds part of its price. */
export function sellTurret(world: World, team: Team, slot: number): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  const turret = side.base.turrets[slot];
  if (!turret) return fail('invalid-slot');

  const refund = turretRefund(world, turret.def.cost);
  side.gold += refund;
  side.base.turrets[slot] = null;
  world.events.emit('turretSold', { team, slot, def: turret.def, refund });
  return OK;
}

/** Unlocks one more turret slot on the base. */
export function buyTurretSlot(world: World, team: Team): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  const cost = nextTurretSlotCost(world, side);
  if (cost === undefined) return fail('no-free-slot');
  if (side.gold < cost) return fail('not-enough-gold');

  side.gold -= cost;
  side.base.turrets.push(null);
  world.events.emit('turretSlotBought', { team, slot: side.base.turrets.length - 1 });
  return OK;
}

/**
 * Advances the side to the next era once it has earned enough experience.
 * The base keeps its relative health; existing buildings, units and turrets
 * stay, and the new era's buildings and turrets become available. The built-in
 * defences are rebuilt in the new era's fashion: the base tower is replaced,
 * and an outpost that still stands keeps its relative health and gets the new
 * tower. A broken outpost stays broken.
 *
 * Upgrades do not carry over: every building drops back to level 1 and loses
 * its equipment. A new age starts from scratch.
 */
export function evolve(world: World, team: Team): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  const era = currentEra(world, side);
  const next = nextEra(world, side);
  if (!next) return fail('final-era');
  if (side.xp < era.evolveXp) return fail('not-enough-xp');

  const healthFraction = side.base.hp / side.base.maxHp;
  side.eraId = next.id;
  side.base.maxHp = next.baseHp;
  side.base.hp = Math.max(1, Math.round(next.baseHp * healthFraction));
  if (side.base.tower && next.baseTower !== undefined) {
    side.base.tower = createTurret(world.content.turrets.get(next.baseTower));
  }
  const outpost = side.outpost;
  if (outpost && outpost.hp > 0 && next.outpost) {
    const fraction = outpost.hp / outpost.maxHp;
    outpost.maxHp = next.outpost.hp;
    outpost.hp = Math.max(1, Math.round(next.outpost.hp * fraction));
    outpost.tower = createTurret(world.content.turrets.get(next.outpost.tower));
  }
  for (const building of side.buildings) {
    if (!building) continue;
    building.level = 1;
    building.equipped = false;
  }
  world.events.emit('eraChanged', { team, era: next });
  return OK;
}
