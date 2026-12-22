import type { UnitDef } from '@/content/types';
import { levelMultiplier, waveMultiplier } from './queries';
import type { Team } from './types';
import type { Unit, World } from './world';

export interface SpawnOptions {
  /** Position along the lane. Defaults to the front edge of the side's base. */
  x?: number;
  /** Level of the producing building (1 = ordinary). */
  level?: number;
  /** Depth row, from the camp row of the producing building. */
  row?: number;
  /** Number of the wave the unit belongs to. */
  wave?: number;
  /**
   * Height above the ground to start at. Defaults to the unit's flying
   * altitude; a ground unit given an altitude drops down before it can act.
   */
  altitude?: number;
  /** Set to false for units that replace another one, so they are not counted as deployed. */
  counted?: boolean;
}

/**
 * Creates a unit and puts it on the field. Waves use this for every unit they
 * send out (`systems/waves.ts`); tests and special effects can call it directly.
 */
export function spawnUnit(
  world: World,
  team: Team,
  def: UnitDef,
  options: SpawnOptions = {},
): Unit {
  const level = options.level ?? 1;
  const wave = options.wave ?? world.wave.number;
  const power = levelMultiplier(world, level) * waveMultiplier(world, wave);
  const maxHp = Math.round(def.maxHp * power);
  const unit: Unit = {
    kind: 'unit',
    id: world.nextId++,
    def,
    team,
    row: options.row ?? 0,
    wave,
    level,
    maxHp,
    power,
    x: options.x ?? world.sides[team].base.frontX,
    altitude: options.altitude ?? def.flying?.altitude ?? 0,
    hp: maxHp,
    state: 'idle',
    moving: false,
    cooldown: 0,
    attackTime: -1,
    attackDelivered: false,
    walked: 0,
    deathTime: 0,
  };
  world.units.push(unit);
  if (options.counted !== false) world.sides[team].stats.unitsDeployed++;
  world.events.emit('unitSpawned', { unit });
  return unit;
}
