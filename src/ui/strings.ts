import type { CommandFailure } from '@/sim/commands';

/**
 * Every piece of interface text, in one place.
 *
 * Names and descriptions of buildings, units, turrets and eras live with their
 * definitions in `src/content`. To translate the game, replace this object (and
 * the content texts) — nothing else contains user-visible language.
 */
export const STRINGS = {
  menu: {
    tagline: 'Led stammen din gjennom epokene – og knus fiendens leir.',
    play: 'Spill',
    difficulty: 'Vanskelighetsgrad',
    orientation: 'Skjermretning',
    orientations: { auto: 'Auto', portrait: 'Stående', landscape: 'Liggende' },
    howToTitle: 'Slik spiller du',
    howTo: [
      'Bygg i leiren din. Hver bygning sender ut en kriger i hver bølge – helt av seg selv.',
      'Plasseringen er formasjonen: krigere fra plassene lengst til høyre går fremst.',
      'Oppgrader bygninger for sterkere krigere, og kjøp utstyr som endrer hvordan de slåss.',
      'Begge sider har et vakttårn med mur ute på banen og et høvdingtårn på leiren. Muren må rives før noen slipper forbi.',
      'Tårnene er sterke, særlig tidlig – men fiender de feller, gir bare halv gullbelønning.',
      'Ødelegg fiendens leir for å vinne.',
    ],
    install: 'Installer som app',
    installHintIos: 'På iPhone/iPad: trykk Del-knappen og velg «Legg til på Hjem-skjerm».',
    installed: 'Spillet er installert og kan spilles uten nett.',
    version: 'Versjon',
  },
  hud: {
    you: 'Deg',
    enemy: 'Fiende',
    camp: 'Leir',
    defence: 'Forsvar',
    wave: 'Bølge',
    unitsPerWave: 'per bølge',
    waveBoost: 'Sent i kampen blir krigerne sterkere for hver bølge',
    rear: '◀ Bakerst',
    front: 'Fremst ▶',
    emptyPlot: 'Ledig plass',
    level: 'Nivå',
    upgrade: 'Oppgrader',
    maxLevel: 'Maks nivå',
    equipped: 'Kjøpt',
    demolish: 'Riv',
    confirm: 'Bekreft',
    minimap: 'Oversikt over slagmarken',
    follow: 'Følg kampen',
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
    waves: 'Bølger',
    kills: 'Felte fiender',
    losses: 'Tapte krigere',
    again: 'Spill igjen',
    quit: 'Hovedmeny',
  },
} as const;

/** Explanations shown when a command is refused. `null` = stay silent. */
export const FAILURE_MESSAGES: Record<CommandFailure, string | null> = {
  'game-over': null,
  'unknown-id': null,
  'not-available': 'Ikke tilgjengelig i denne epoken',
  'not-enough-gold': 'Ikke nok gull',
  'no-free-plot': 'Plassen er opptatt',
  'invalid-plot': null,
  'max-level': 'Bygningen er på høyeste nivå',
  'no-equipment': null,
  'already-equipped': 'Utstyret er allerede kjøpt',
  'no-free-slot': 'Ingen ledig plass på tårnet',
  'invalid-slot': null,
  'not-enough-xp': 'Ikke nok erfaring ennå',
  'final-era': 'Flere epoker kommer i en senere versjon',
};
