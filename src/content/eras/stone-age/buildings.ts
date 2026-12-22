import type { BuildingDef } from '@/content/types';
import { mammothRider, rockThrower, spearHunter } from './units';

/**
 * Stone Age production buildings: one per unit type.
 *
 * A building is a permanent investment — it sends out its unit in every wave
 * for the rest of the match. Prices therefore reflect the value of the unit
 * *per wave*, and the choice between many cheap buildings and one expensive
 * one is the core decision of the game.
 */

export const huntersHut: BuildingDef = {
  id: 'hunters-hut',
  name: 'Jegerhytte',
  description: 'Sender ut en spydjeger i hver bølge.',
  cost: 100,
  unit: spearHunter.id,
};

export const throwersCamp: BuildingDef = {
  id: 'throwers-camp',
  name: 'Kasteplass',
  description: 'Sender ut en steinkaster i hver bølge.',
  cost: 130,
  unit: rockThrower.id,
};

export const mammothPen: BuildingDef = {
  id: 'mammoth-pen',
  name: 'Mammutinnhegning',
  description: 'Sender ut en mammutrytter i hver bølge.',
  cost: 420,
  unit: mammothRider.id,
};

export const stoneAgeBuildings: readonly BuildingDef[] = [huntersHut, throwersCamp, mammothPen];
