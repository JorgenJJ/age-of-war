import { abilityEffects } from './abilities';
import { currentEra, nextEra, nextTurretSlotCost, turretRefund } from './queries';
import type { Team } from './types';
import type { World } from './world';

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
  | 'queue-full'
  | 'no-free-slot'
  | 'invalid-slot'
  | 'on-cooldown'
  | 'not-enough-xp'
  | 'final-era';

export type CommandResult = { ok: true } | { ok: false; reason: CommandFailure };

const OK: CommandResult = { ok: true };
const fail = (reason: CommandFailure): CommandResult => ({ ok: false, reason });

/** Pays for a unit and appends it to the training queue. */
export function trainUnit(world: World, team: Team, unitId: string): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  const def = world.content.units.find(unitId);
  if (!def) return fail('unknown-id');
  if (!currentEra(world, side).units.includes(unitId)) return fail('not-available');
  if (side.queue.length >= world.config.maxQueueLength) return fail('queue-full');
  if (side.gold < def.cost) return fail('not-enough-gold');

  side.gold -= def.cost;
  side.queue.push({ def, remaining: def.trainTime });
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
  // A freshly built turret needs a moment before its first shot.
  turrets[index] = { def, cooldown: 0.5, sinceShot: 999 };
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

/** Triggers the current era's special ability. */
export function useAbility(world: World, team: Team): CommandResult {
  if (world.outcome) return fail('game-over');
  const side = world.sides[team];
  if (side.abilityCooldown > 0) return fail('on-cooldown');

  const def = world.content.abilities.get(currentEra(world, side).ability);
  const effect = abilityEffects.get(def.effect);
  world.abilities.push({
    id: world.nextId++,
    def,
    team,
    elapsed: 0,
    state: effect.start(world, team, def.params),
  });
  side.abilityCooldown = def.cooldown;
  world.events.emit('abilityUsed', { team, def });
  return OK;
}

/**
 * Advances the side to the next era once it has earned enough experience.
 * The base keeps its relative health, existing units and turrets stay, and the
 * new era's units, turrets and ability become available.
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
  side.abilityCooldown = 0;
  world.events.emit('eraChanged', { team, era: next });
  return OK;
}
