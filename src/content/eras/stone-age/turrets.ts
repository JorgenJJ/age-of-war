import type { ProjectileDef, TurretDef } from '@/content/types';

/** Stone Age base defences and everything that flies through the air in this era. */

export const javelinPost: TurretDef = {
  id: 'javelin-post',
  name: 'Spydkaster',
  description: 'Rask og presis mot enkeltmål.',
  cost: 120,
  damage: 10,
  range: 220,
  cooldown: 1.3,
  projectile: 'javelin',
};

export const boulderSling: TurretDef = {
  id: 'boulder-sling',
  name: 'Steinvippe',
  description: 'Slynger kampesteiner som skader alle i nedslagsfeltet.',
  cost: 320,
  damage: 22,
  range: 260,
  cooldown: 2.8,
  projectile: 'boulder',
};

/**
 * The built-in defences. They are not for sale: every side starts with them.
 * They do not grow with the match, so they dominate the first waves and matter
 * less and less as the armies get bigger — and they pay only part of the
 * bounty for what they kill.
 */
export const chiefsTower: TurretDef = {
  id: 'chiefs-tower',
  name: 'Høvdingtårn',
  description: 'Leirens eget tårn. Slynger tunge spyd mot alt som kommer nær.',
  cost: 0,
  damage: 45,
  range: 250,
  cooldown: 1.0,
  projectile: 'heavy-javelin',
  bountyShare: 0.5,
};

export const outpostTower: TurretDef = {
  id: 'outpost-tower',
  name: 'Vakttårn',
  description: 'Vokter muren ute på sletta.',
  cost: 0,
  damage: 22,
  range: 200,
  cooldown: 0.8,
  projectile: 'javelin',
  bountyShare: 0.5,
};

/** The turrets a side can buy, in button order. */
export const stoneAgeTurrets: readonly TurretDef[] = [javelinPost, boulderSling];

/** Every turret definition of the era, bought or built in. */
export const stoneAgeTurretDefs: readonly TurretDef[] = [
  ...stoneAgeTurrets,
  chiefsTower,
  outpostTower,
];

export const stoneAgeProjectiles: readonly ProjectileDef[] = [
  { id: 'thrown-rock', speed: 260, arc: 0.18 },
  { id: 'javelin', speed: 420, arc: 0.07 },
  { id: 'heavy-javelin', speed: 460, arc: 0.06 },
  { id: 'boulder', speed: 300, arc: 0.28, splashRadius: 30 },
];
