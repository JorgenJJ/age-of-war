import type { UnitDef } from '@/content/types';

/**
 * Stone Age units.
 *
 * The four basic units counter each other:
 * - Spear hunters are cheap and many; they overrun rock throwers.
 * - The mammoth rider's sweeping blow hits a whole crowd, which makes it the
 *   answer to massed hunters — but it is slow and slows its whole wave.
 * - Rock throwers strike from a distance, so several can wear a target down
 *   before it reaches them — as long as something stands between them and the
 *   enemy. They are also the only unit that can bring down a lizard rider.
 * - Lizard riders hover out of reach of spears and tusks and pick melee units
 *   apart from above, but they are frail and out-ranged by rock throwers and
 *   by the turrets of a base.
 *
 * Each basic unit has an *equipped* variant, sent out by a building once its
 * equipment has been bought (see `buildings.ts`). A variant is a complete unit
 * of its own with its own drawing, so the equipment is visible on the field.
 *
 * Units cost nothing themselves — their price is the building that produces
 * them. Bounties are small for the same reason: units come back every wave, so
 * kills are a bonus, not the economy.
 *
 * Run `npm run balance` after changing numbers.
 */

// --- Spear hunter --------------------------------------------------------------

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

/** Equipped: swaps the spear for a heavy bone club that hits harder. */
export const clubHunter: UnitDef = {
  ...spearHunter,
  id: 'club-hunter',
  name: 'Klubbejeger',
  description: 'Nærkjemper med beinklubbe som slår hardere.',
  attack: { ...spearHunter.attack, damage: 23 },
  bounty: { gold: 6, xp: 24 },
};

// --- Rock thrower --------------------------------------------------------------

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

/**
 * Equipped: a sack of rocks on the back. The thrower no longer has to stop to
 * pick up ammunition, so it throws while walking and moves up right behind the
 * front line instead of hanging back at full range.
 */
export const sackThrower: UnitDef = {
  ...rockThrower,
  id: 'sack-thrower',
  name: 'Sekkekaster',
  description: 'Kaster mens den går, og rykker fram bak frontlinja.',
  attack: { ...rockThrower.attack, cooldown: 0.9 },
  skirmish: { follow: 16 },
  bounty: { gold: 8, xp: 32 },
};

// --- Lizard rider --------------------------------------------------------------

/**
 * What is left of a lizard rider when the lizard is shot down (see
 * `hideWingRider`): the rider on foot, half as good as a proper rock thrower.
 */
export const groundedRider: UnitDef = {
  ...rockThrower,
  id: 'grounded-rider',
  name: 'Rytter til fots',
  description: 'Har mistet øgla, men kaster videre – halvparten så godt som en steinkaster.',
  maxHp: 22,
  attack: { ...rockThrower.attack, damage: 9 },
  bounty: { gold: 3, xp: 12 },
};

export const lizardRider: UnitDef = {
  id: 'lizard-rider',
  name: 'Øglerytter',
  description: 'Svever utenfor rekkevidde for nærkjempere og kaster stein ovenfra.',
  maxHp: 50,
  speed: 46,
  radius: 14,
  height: 26,
  flying: { altitude: 56 },
  attack: {
    kind: 'ranged',
    damage: 15,
    range: 95,
    cooldown: 1.3,
    windup: 0.45,
    projectile: 'thrown-rock',
  },
  bounty: { gold: 10, xp: 40 },
};

/** Equipped: a hide to glide down on. When the lizard falls, the rider lands and fights on. */
export const hideWingRider: UnitDef = {
  ...lizardRider,
  id: 'hide-wing-rider',
  name: 'Øglerytter med fallskinn',
  description: 'Når øgla faller, daler rytteren ned og kjemper videre til fots.',
  leaves: groundedRider.id,
};

// --- Mammoth rider -------------------------------------------------------------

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

/** Equipped: plates of wood lashed to the mammoth's flanks and forehead. */
export const armouredMammoth: UnitDef = {
  ...mammothRider,
  id: 'armoured-mammoth',
  name: 'Pansret mammut',
  description: 'Mammutrytter med trerustning som tåler mer.',
  maxHp: 650,
  bounty: { gold: 32, xp: 128 },
};

export const stoneAgeUnits: readonly UnitDef[] = [
  spearHunter,
  clubHunter,
  rockThrower,
  sackThrower,
  lizardRider,
  hideWingRider,
  groundedRider,
  mammothRider,
  armouredMammoth,
];
