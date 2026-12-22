import { nextEraOf } from '@/content/ContentDb';
import type { AttackDef, EraDef, UnitDef } from '@/content/types';
import type { Team } from './types';
import { directionOf, opponentOf } from './types';
import type { Base, Building, Side, Target, Unit, World } from './world';

/**
 * Read-only helpers for asking questions about the world. Shared by systems,
 * the AI, the renderer and the HUD so that rules such as "where does a turret
 * sit" or "how far apart are these two" are defined exactly once.
 */

export function isAlive(target: Target): boolean {
  return target.kind === 'unit' ? target.state !== 'dying' : target.hp > 0;
}

/** Living units of one team (no particular order). */
export function livingUnits(world: World, team: Team): Unit[] {
  return world.units.filter((unit) => unit.team === team && unit.state !== 'dying');
}

/**
 * Free space between a unit and a target, edge to edge. Zero or negative means
 * they touch/overlap. For a base the distance is measured to its front edge.
 */
export function gapBetween(unit: Unit, target: Target): number {
  if (target.kind === 'unit') {
    return Math.abs(target.x - unit.x) - target.def.radius - unit.def.radius;
  }
  return (target.frontX - unit.x) * directionOf(unit.team) - unit.def.radius;
}

/**
 * Whether an attack can hurt a target at all. Flying units are out of reach of
 * melee attacks; everything else can be hit by anything.
 */
export function canReach(attack: AttackDef, target: Target): boolean {
  return target.kind === 'base' || attack.kind === 'ranged' || !target.def.flying;
}

/**
 * What a unit should fight right now: the closest living enemy unit it can
 * reach, or the enemy base when that is closer (or no such enemy is left).
 */
export function findTargetFor(world: World, unit: Unit): { target: Target; gap: number } {
  const enemyBase = world.sides[opponentOf(unit.team)].base;
  let target: Target = enemyBase;
  let gap = gapBetween(unit, enemyBase);
  for (const other of world.units) {
    if (other.team === unit.team || other.state === 'dying') continue;
    if (!canReach(unit.def.attack, other)) continue;
    const otherGap = gapBetween(unit, other);
    if (otherGap < gap) {
      gap = otherGap;
      target = other;
    }
  }
  return { target, gap };
}

/** Height above the ground at which a target is struck. */
export function hitHeightOf(world: World, target: Target): number {
  return target.kind === 'unit'
    ? target.altitude + target.def.height * 0.6
    : world.config.baseHitHeight;
}

/** World position of a turret slot's muzzle. `height` is above the ground. */
export function turretMountPosition(
  world: World,
  base: Base,
  slot: number,
): { x: number; height: number } {
  const mount = world.config.turretMount;
  return {
    x: base.x + directionOf(base.team) * mount.x,
    height: mount.baseHeight + slot * mount.spacing,
  };
}

export function currentEra(world: World, side: Side): EraDef {
  return world.content.eras.get(side.eraId);
}

/** The era a side would evolve into, or `undefined` in the final era. */
export function nextEra(world: World, side: Side): EraDef | undefined {
  return nextEraOf(world.content, side.eraId);
}

/** Price of the next turret slot, or `undefined` when all slots are unlocked. */
export function nextTurretSlotCost(world: World, side: Side): number | undefined {
  return world.config.turretSlotCosts[side.base.turrets.length];
}

/** Strength multiplier (health, damage, bounty) of units from a building of the given level. */
export function levelMultiplier(world: World, level: number): number {
  return 1 + (level - 1) * world.config.levelBonus;
}

/** Price of the building's next upgrade, or `undefined` at the maximum level. */
export function upgradeCost(world: World, building: Building): number | undefined {
  if (building.level >= world.config.buildingMaxLevel) return undefined;
  return Math.round(building.def.cost * building.level * world.config.upgradeCostFactor);
}

/** The unit a building currently sends out: its equipped variant once the equipment is bought. */
export function producedUnit(world: World, building: Building): UnitDef {
  const equipment = building.equipped ? building.def.equipment : undefined;
  return world.content.units.get(equipment ? equipment.unit : building.def.unit);
}

/** Everything spent on a building so far: its price plus all upgrades and equipment. */
export function buildingInvestment(world: World, building: Building): number {
  let total = building.def.cost + (building.equipped ? (building.def.equipment?.cost ?? 0) : 0);
  for (let level = 1; level < building.level; level++) {
    total += Math.round(building.def.cost * level * world.config.upgradeCostFactor);
  }
  return total;
}

/** Gold returned when the building is demolished. */
export function buildingRefund(world: World, building: Building): number {
  return Math.floor(buildingInvestment(world, building) * world.config.buildingSellRefund);
}

/** The camp row of a plot — and thereby the file its units march in. */
export function plotRow(world: World, plot: number): number {
  return Math.floor(plot / world.config.camp.columns);
}

/** The camp column of a plot: 0 is closest to the base and leads its file. */
export function plotColumn(world: World, plot: number): number {
  return plot % world.config.camp.columns;
}

/**
 * Where a camp plot is along the lane. Used for drawing only — units always
 * enter the field at the base's front edge.
 */
export function plotX(world: World, base: Base, plot: number): number {
  const camp = world.config.camp;
  const distance =
    camp.offset + plotColumn(world, plot) * camp.spacing + plotRow(world, plot) * camp.rowShift;
  return base.x - directionOf(base.team) * distance;
}

/** Total number of units a side's camp sends out per wave. */
export function unitsPerWave(side: Side): number {
  let total = 0;
  for (const building of side.buildings) total += building ? (building.def.count ?? 1) : 0;
  return total;
}

/** Gold returned when the given turret price is refunded. */
export function turretRefund(world: World, cost: number): number {
  return Math.floor(cost * world.config.turretSellRefund);
}

/** Seconds a unit stays locked in its attack pose after the hit has landed. */
const ATTACK_RECOVERY = 0.2;

/**
 * Total length of a unit's attack animation: the windup plus a short recovery.
 * Shared by the unit logic and the renderer so the animation matches the hit.
 */
export function attackSwingDuration(def: UnitDef): number {
  return Math.min(def.attack.cooldown, def.attack.windup + ATTACK_RECOVERY);
}
