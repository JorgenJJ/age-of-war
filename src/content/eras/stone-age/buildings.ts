import type { BuildingDef } from '@/content/types';
import {
  armouredMammoth,
  clubHunter,
  hideWingRider,
  lizardRider,
  mammothRider,
  rockThrower,
  sackThrower,
  spearHunter,
} from './units';

/**
 * Stone Age production buildings: one per unit type.
 *
 * A building is a permanent investment — it sends out its unit in every wave
 * for the rest of the match. Prices therefore reflect the value of the unit
 * *per wave*, and the choice between many cheap buildings and one expensive
 * one is the core decision of the game.
 *
 * On top of its levels (more health and damage), every building has one piece
 * of *equipment*: a one-off purchase that changes what its unit carries, and
 * thereby how it fights.
 */

export const huntersHut: BuildingDef = {
  id: 'hunters-hut',
  name: 'Jegerhytte',
  description: 'Sender ut en spydjeger i hver bølge.',
  cost: 100,
  unit: spearHunter.id,
  equipment: {
    name: 'Beinklubbe',
    effect: '+50 % skade',
    description: 'Jegerne bytter spydet mot en tung beinklubbe: 50 % mer skade.',
    cost: 60,
    unit: clubHunter.id,
  },
};

export const throwersCamp: BuildingDef = {
  id: 'throwers-camp',
  name: 'Kasteplass',
  description: 'Sender ut en steinkaster i hver bølge.',
  cost: 130,
  unit: rockThrower.id,
  equipment: {
    name: 'Steinsekk',
    effect: 'Kaster oftere',
    description:
      'Med stein i sekken kaster de oftere, kaster mens de går og rykker fram bak frontlinja.',
    cost: 70,
    unit: sackThrower.id,
  },
};

export const lizardRoost: BuildingDef = {
  id: 'lizard-roost',
  name: 'Øglerede',
  description: 'Sender ut en øglerytter i hver bølge. Nærkjempere når ikke opp til dem.',
  cost: 190,
  unit: lizardRider.id,
  equipment: {
    name: 'Fallskinn',
    effect: 'Rytter lander',
    description: 'Når øgla faller, daler rytteren ned og kjemper videre som en svak steinkaster.',
    cost: 70,
    unit: hideWingRider.id,
  },
};

export const mammothPen: BuildingDef = {
  id: 'mammoth-pen',
  name: 'Mammutinnhegning',
  description: 'Sender ut en mammutrytter i hver bølge.',
  cost: 420,
  unit: mammothRider.id,
  equipment: {
    name: 'Trerustning',
    effect: '+25 % liv',
    description: 'Plater av tre på mammuten: 25 % mer liv.',
    cost: 110,
    unit: armouredMammoth.id,
  },
};

export const stoneAgeBuildings: readonly BuildingDef[] = [
  huntersHut,
  throwersCamp,
  lizardRoost,
  mammothPen,
];
