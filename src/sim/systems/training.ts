import type { UnitDef } from '@/content/types';
import type { System } from '../System';
import type { Team } from '../types';
import { directionOf, TEAMS } from '../types';
import type { Unit, World } from '../world';

/**
 * Works through each side's training queue and puts finished units on the field.
 *
 * Only the first order in the queue makes progress. A finished unit waits in
 * the queue while the spawn point at the base's front edge is occupied, so
 * units never appear on top of each other.
 */
export const trainingSystem: System = {
  name: 'training',
  update(world, dt) {
    for (const team of TEAMS) {
      const side = world.sides[team];
      const order = side.queue[0];
      if (!order) continue;

      order.remaining = Math.max(0, order.remaining - dt);
      if (order.remaining > 0) continue;
      if (!isSpawnPointFree(world, team, order.def)) continue;

      side.queue.shift();
      side.stats.unitsTrained++;
      spawnUnit(world, team, order.def);
    }
  },
};

/** Creates a unit at its side's spawn point. Exported for tests and special effects. */
export function spawnUnit(world: World, team: Team, def: UnitDef, x?: number): Unit {
  const unit: Unit = {
    kind: 'unit',
    id: world.nextId++,
    def,
    team,
    x: x ?? world.sides[team].base.frontX,
    hp: def.maxHp,
    state: 'idle',
    cooldown: 0,
    attackTime: -1,
    attackDelivered: false,
    walked: 0,
    deathTime: 0,
  };
  world.units.push(unit);
  world.events.emit('unitSpawned', { unit });
  return unit;
}

function isSpawnPointFree(world: World, team: Team, def: UnitDef): boolean {
  const spawnX = world.sides[team].base.frontX;
  const dir = directionOf(team);
  for (const unit of world.units) {
    if (unit.team !== team || unit.state === 'dying') continue;
    const clearance = (unit.x - spawnX) * dir - unit.def.radius - def.radius;
    if (clearance < world.config.unitSpacing) return false;
  }
  return true;
}
