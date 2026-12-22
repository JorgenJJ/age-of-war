import type { UnitDef } from '@/content/types';

/**
 * Stone Age units.
 *
 * The three units counter each other:
 * - Spear hunters are cheap and many; they overrun rock throwers.
 * - The mammoth rider's sweeping blow hits a whole crowd, which makes it the
 *   answer to massed hunters — but it is slow and slows its whole wave.
 * - Rock throwers strike from a distance, so several can wear a target down
 *   before it reaches them — as long as something stands between them and the
 *   enemy. Hunters in front and throwers behind hold their own against a mammoth.
 *
 * Units cost nothing themselves — their price is the building that produces
 * them (see `buildings.ts`). Bounties are small for the same reason: units
 * come back every wave, so kills are a bonus, not the economy.
 *
 * Run `npm run balance` after changing numbers.
 */

export const spearHunter: UnitDef = {
  id: 'spear-hunter',
  name: 'Spydjeger',
  description: 'Nærkjemper som holder linja.',
  maxHp: 80,
  speed: 44,
  radius: 9,
  height: 36,
  attack: { kind: 'melee', damage: 15, range: 12, cooldown: 0.9, windup: 0.35 },
  bounty: { gold: 5, xp: 20 },
};

export const rockThrower: UnitDef = {
  id: 'rock-thrower',
  name: 'Steinkaster',
  description: 'Skjør, men treffer på lang avstand.',
  maxHp: 45,
  speed: 40,
  radius: 9,
  height: 36,
  attack: {
    kind: 'ranged',
    damage: 18,
    range: 125,
    cooldown: 1.3,
    windup: 0.45,
    projectile: 'thrown-rock',
  },
  bounty: { gold: 7, xp: 28 },
};

export const mammothRider: UnitDef = {
  id: 'mammoth-rider',
  name: 'Mammutrytter',
  description: 'Treg kjempe som feier ned flere fiender i slengen.',
  maxHp: 520,
  speed: 30,
  radius: 26,
  height: 62,
  attack: { kind: 'melee', damage: 26, range: 16, cooldown: 1.8, windup: 0.6, cleave: 26 },
  bounty: { gold: 28, xp: 110 },
};

export const stoneAgeUnits: readonly UnitDef[] = [spearHunter, rockThrower, mammothRider];
