import type { ArtPack } from '@/render/art';
import { aurochsStampede } from '../abilities';
import { huntersHut, mammothPen, throwersCamp } from '../buildings';
import { stoneAge } from '../index';
import { boulderSling, javelinPost } from '../turrets';
import { mammothRider, rockThrower, spearHunter } from '../units';
import { stoneAgeBackground } from './background';
import { stoneAgeBaseArt } from './base';
import { huntersHutArt, mammothPenArt, throwersCampArt } from './buildings';
import { stampedeArt } from './stampede';
import { boulderArt, boulderSlingArt, javelinArt, javelinPostArt, thrownRockArt } from './turrets';
import { mammothRiderArt, rockThrowerArt, spearHunterArt } from './units';

/**
 * All Stone Age drawings, keyed by the id of the content they belong to.
 *
 * Keys reference the definitions themselves (`[spearHunter.id]`) rather than
 * repeating id strings, so renaming an id cannot silently detach its art.
 */
export const stoneAgeArt: ArtPack = {
  units: {
    [spearHunter.id]: spearHunterArt,
    [rockThrower.id]: rockThrowerArt,
    [mammothRider.id]: mammothRiderArt,
  },
  buildings: {
    [huntersHut.id]: huntersHutArt,
    [throwersCamp.id]: throwersCampArt,
    [mammothPen.id]: mammothPenArt,
  },
  turrets: {
    [javelinPost.id]: javelinPostArt,
    [boulderSling.id]: boulderSlingArt,
  },
  projectiles: {
    'thrown-rock': thrownRockArt,
    javelin: javelinArt,
    boulder: boulderArt,
  },
  bases: { [stoneAge.id]: stoneAgeBaseArt },
  backgrounds: { [stoneAge.id]: stoneAgeBackground },
  abilities: { [aurochsStampede.id]: stampedeArt },
};
