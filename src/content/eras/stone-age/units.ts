import type { UnitDef } from '@/content/types';

/**
 * Stone Age units.
 *
 * Roles: the spear hunter is the cheap front line, the rock thrower deals
 * damage from behind it, and the mammoth rider is the expensive battering ram.
 * Bounties are 60 % of the price in gold and 200 % in XP: a kill never pays for
 * itself, so throwing units away feeds the opponent, but trading well snowballs.
 *
 * Because melee units fight one at a time on the single lane, a big unit beats
 * its price in small melee units; ranged units behind a front line are the
 * answer. Run `npm run balance` after changing numbers.
 */

export const spearHunter: UnitDef = {
  id: 'spear-hunter',
  name: 'Spydjeger',
  description: 'Billig nærkjemper som holder linja.',
  cost: 25,
  trainTime: 1.6,
  maxHp: 80,
  speed: 44,
  radius: 9,
  height: 36,
  attack: { kind: 'melee', damage: 15, range: 12, cooldown: 0.9, windup: 0.35 },
  bounty: { gold: 15, xp: 50 },
};

export const rockThrower: UnitDef = {
  id: 'rock-thrower',
  name: 'Steinkaster',
  description: 'Skjør, men treffer på lang avstand.',
  cost: 35,
  trainTime: 2.2,
  maxHp: 45,
  speed: 40,
  radius: 9,
  height: 36,
  attack: {
    kind: 'ranged',
    damage: 13,
    range: 125,
    cooldown: 1.3,
    windup: 0.45,
    projectile: 'thrown-rock',
  },
  bounty: { gold: 21, xp: 70 },
};

export const mammothRider: UnitDef = {
  id: 'mammoth-rider',
  name: 'Mammutrytter',
  description: 'Treg og dyr, men tåler og gjør enorm skade.',
  cost: 180,
  trainTime: 6.5,
  maxHp: 420,
  speed: 30,
  radius: 26,
  height: 62,
  attack: { kind: 'melee', damage: 45, range: 16, cooldown: 1.8, windup: 0.6 },
  bounty: { gold: 108, xp: 360 },
};

export const stoneAgeUnits: readonly UnitDef[] = [spearHunter, rockThrower, mammothRider];
