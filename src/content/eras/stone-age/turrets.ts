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

export const stoneAgeTurrets: readonly TurretDef[] = [javelinPost, boulderSling];

export const stoneAgeProjectiles: readonly ProjectileDef[] = [
  { id: 'thrown-rock', speed: 260, arc: 0.18 },
  { id: 'javelin', speed: 420, arc: 0.07 },
  { id: 'boulder', speed: 300, arc: 0.28, splashRadius: 30 },
];
