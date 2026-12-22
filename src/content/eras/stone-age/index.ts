import type { ContentPack, EraDef } from '@/content/types';
import { stoneAgeBuildings } from './buildings';
import {
  chiefsTower,
  outpostTower,
  stoneAgeProjectiles,
  stoneAgeTurretDefs,
  stoneAgeTurrets,
} from './turrets';
import { stoneAgeUnits } from './units';

/**
 * The Stone Age — the first era.
 *
 * This folder is a complete, self-contained era:
 * - `buildings.ts`, `units.ts`, `turrets.ts` — the numbers (pure data)
 * - `art/` — how everything is drawn (see `art/index.ts`)
 *
 * It is plugged into the game in exactly two places:
 * `src/content/index.ts` (data) and `src/content/art.ts` (drawings).
 */
export const stoneAge: EraDef = {
  id: 'stone-age',
  name: 'Steinalderen',
  baseHp: 1500,
  buildings: stoneAgeBuildings.map((building) => building.id),
  turrets: stoneAgeTurrets.map((turret) => turret.id),
  baseTower: chiefsTower.id,
  outpost: { hp: 1300, tower: outpostTower.id },
  evolveXp: 4000,
};

export const stoneAgePack: ContentPack = {
  eras: [stoneAge],
  buildings: stoneAgeBuildings,
  units: stoneAgeUnits,
  turrets: stoneAgeTurretDefs,
  projectiles: stoneAgeProjectiles,
};
