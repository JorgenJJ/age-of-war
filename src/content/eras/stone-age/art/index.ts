import type { ArtPack } from '@/render/art';
import { huntersHut, lizardRoost, mammothPen, throwersCamp } from '../buildings';
import { stoneAge } from '../index';
import { boulderSling, chiefsTower, javelinPost, outpostTower } from '../turrets';
import {
  armouredMammoth,
  clubHunter,
  groundedRider,
  hideWingRider,
  lizardRider,
  mammothRider,
  rockThrower,
  sackThrower,
  spearHunter,
} from '../units';
import { stoneAgeBackground } from './background';
import { stoneAgeBaseArt } from './base';
import { stoneAgeOutpostArt } from './outpost';
import { huntersHutArt, lizardRoostArt, mammothPenArt, throwersCampArt } from './buildings';
import {
  boulderArt,
  boulderSlingArt,
  chiefsTowerArt,
  heavyJavelinArt,
  javelinArt,
  javelinPostArt,
  outpostTowerArt,
  thrownRockArt,
} from './turrets';
import {
  armouredMammothArt,
  clubHunterArt,
  groundedRiderArt,
  hideWingRiderArt,
  lizardRiderArt,
  mammothRiderArt,
  rockThrowerArt,
  sackThrowerArt,
  spearHunterArt,
} from './units';

/**
 * All Stone Age drawings, keyed by the id of the content they belong to.
 *
 * Keys reference the definitions themselves (`[spearHunter.id]`) rather than
 * repeating id strings, so renaming an id cannot silently detach its art.
 */
export const stoneAgeArt: ArtPack = {
  units: {
    [spearHunter.id]: spearHunterArt,
    [clubHunter.id]: clubHunterArt,
    [rockThrower.id]: rockThrowerArt,
    [sackThrower.id]: sackThrowerArt,
    [lizardRider.id]: lizardRiderArt,
    [hideWingRider.id]: hideWingRiderArt,
    [groundedRider.id]: groundedRiderArt,
    [mammothRider.id]: mammothRiderArt,
    [armouredMammoth.id]: armouredMammothArt,
  },
  buildings: {
    [huntersHut.id]: huntersHutArt,
    [throwersCamp.id]: throwersCampArt,
    [lizardRoost.id]: lizardRoostArt,
    [mammothPen.id]: mammothPenArt,
  },
  turrets: {
    [javelinPost.id]: javelinPostArt,
    [boulderSling.id]: boulderSlingArt,
    [chiefsTower.id]: chiefsTowerArt,
    [outpostTower.id]: outpostTowerArt,
  },
  projectiles: {
    'thrown-rock': thrownRockArt,
    javelin: javelinArt,
    'heavy-javelin': heavyJavelinArt,
    boulder: boulderArt,
  },
  bases: { [stoneAge.id]: stoneAgeBaseArt },
  outposts: { [stoneAge.id]: stoneAgeOutpostArt },
  backgrounds: { [stoneAge.id]: stoneAgeBackground },
};
