import type { CommandFailure } from '@/sim/commands';

/**
 * Every piece of interface text, in one place.
 *
 * Names and descriptions of units, turrets, abilities and eras live with their
 * definitions in `src/content`. To translate the game, replace this object (and
 * the content texts) — nothing else contains user-visible language.
 */
export const STRINGS = {
  menu: {
    tagline: 'Led stammen din gjennom epokene – og knus fiendens leir.',
    play: 'Spill',
    difficulty: 'Vanskelighetsgrad',
    howToTitle: 'Slik spiller du',
    howTo: [
      'Tren krigere for gull. De marsjerer selv mot fienden.',
      'Bygg forsvar på tårnet og bruk spesialevnen når det røyner på.',
      'Dra i slagmarken for å se deg rundt. Ødelegg fiendens leir for å vinne.',
    ],
    install: 'Installer som app',
    installHintIos: 'På iPhone/iPad: trykk Del-knappen og velg «Legg til på Hjem-skjerm».',
    installed: 'Spillet er installert og kan spilles uten nett.',
    version: 'Versjon',
  },
  hud: {
    you: 'Deg',
    enemy: 'Fiende',
    units: 'Krigere',
    defence: 'Forsvar',
    queue: 'Trening',
    emptySlot: 'Ledig',
    buySlot: 'Ny plass',
    sell: 'Selg',
    ready: 'Klar',
    nextEra: 'Neste epoke',
    finalEra: 'Siste epoke',
    comingSoon: 'Flere kommer snart',
    pause: 'Pause',
    speed: 'Hastighet',
  },
  pause: {
    title: 'Pause',
    resume: 'Fortsett',
    restart: 'Start på nytt',
    quit: 'Hovedmeny',
  },
  gameOver: {
    victory: 'Seier!',
    defeat: 'Nederlag',
    victoryText: 'Fiendens leir ligger i ruiner.',
    defeatText: 'Leiren din har falt.',
    time: 'Tid',
    kills: 'Felte fiender',
    losses: 'Tapte krigere',
    again: 'Spill igjen',
    quit: 'Hovedmeny',
  },
  rotate: 'Snu enheten til liggende for å spille.',
} as const;

/** Explanations shown when a command is refused. `null` = stay silent. */
export const FAILURE_MESSAGES: Record<CommandFailure, string | null> = {
  'game-over': null,
  'unknown-id': null,
  'not-available': 'Ikke tilgjengelig i denne epoken',
  'not-enough-gold': 'Ikke nok gull',
  'queue-full': 'Treningskøen er full',
  'no-free-slot': 'Ingen ledig plass på tårnet',
  'invalid-slot': null,
  'on-cooldown': 'Evnen lader opp',
  'not-enough-xp': 'Ikke nok erfaring ennå',
  'final-era': 'Flere epoker kommer i en senere versjon',
};
