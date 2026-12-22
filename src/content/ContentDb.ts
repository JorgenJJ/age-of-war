import { Registry } from '@/core/Registry';
import type { BuildingDef, ContentPack, EraDef, ProjectileDef, TurretDef, UnitDef } from './types';

/**
 * Read-only database of all game content, built from one or more
 * {@link ContentPack}s. The simulation receives a `ContentDb` when a match
 * starts and looks everything up by id.
 */
export interface ContentDb {
  readonly eras: Registry<EraDef>;
  readonly buildings: Registry<BuildingDef>;
  readonly units: Registry<UnitDef>;
  readonly turrets: Registry<TurretDef>;
  readonly projectiles: Registry<ProjectileDef>;
  /** Era ids in progression order (first = starting era). */
  readonly eraOrder: readonly string[];
}

/**
 * Merges content packs into a database and validates all cross references, so
 * that a typo in an id is reported immediately at start-up instead of crashing
 * mid-match.
 *
 * Packs are applied in order; the order of the eras across packs is the
 * progression order.
 */
export function createContentDb(packs: readonly ContentPack[]): ContentDb {
  const db = {
    eras: new Registry<EraDef>('era'),
    buildings: new Registry<BuildingDef>('building'),
    units: new Registry<UnitDef>('unit'),
    turrets: new Registry<TurretDef>('turret'),
    projectiles: new Registry<ProjectileDef>('projectile'),
    eraOrder: [] as string[],
  };

  for (const pack of packs) {
    for (const era of pack.eras ?? []) {
      db.eras.register(era.id, era);
      db.eraOrder.push(era.id);
    }
    for (const building of pack.buildings ?? []) db.buildings.register(building.id, building);
    for (const unit of pack.units ?? []) db.units.register(unit.id, unit);
    for (const turret of pack.turrets ?? []) db.turrets.register(turret.id, turret);
    for (const projectile of pack.projectiles ?? [])
      db.projectiles.register(projectile.id, projectile);
  }

  validate(db);
  return db;
}

/** Returns the era that follows `eraId`, or `undefined` if it is the last one. */
export function nextEraOf(db: ContentDb, eraId: string): EraDef | undefined {
  const index = db.eraOrder.indexOf(eraId);
  const nextId = index >= 0 ? db.eraOrder[index + 1] : undefined;
  return nextId === undefined ? undefined : db.eras.get(nextId);
}

function validate(db: ContentDb): void {
  if (db.eraOrder.length === 0) throw new Error('Content must define at least one era.');

  for (const era of db.eras.values()) {
    for (const id of era.buildings) db.buildings.get(id);
    for (const id of era.turrets) db.turrets.get(id);
    if (era.baseTower !== undefined) db.turrets.get(era.baseTower);
    if (era.outpost) db.turrets.get(era.outpost.tower);
  }
  for (const building of db.buildings.values()) {
    db.units.get(building.unit);
    if (building.equipment) db.units.get(building.equipment.unit);
    if ((building.count ?? 1) < 1) {
      throw new Error(`Building "${building.id}": count must be at least 1.`);
    }
  }
  for (const unit of db.units.values()) {
    if (unit.attack.kind === 'ranged') db.projectiles.get(unit.attack.projectile);
    if (unit.leaves !== undefined) db.units.get(unit.leaves);
    if (unit.attack.windup >= unit.attack.cooldown) {
      throw new Error(`Unit "${unit.id}": attack.windup must be shorter than attack.cooldown.`);
    }
  }
  for (const turret of db.turrets.values()) db.projectiles.get(turret.projectile);
}
