/**
 * Balance report: lets the AI play against itself and prints match statistics.
 *
 * Usage: `npm run balance` (optionally `npm run balance -- 50` for 50 matches
 * per pairing). Use it after changing unit numbers, economy settings or AI
 * profiles to see what the change does to match length and win rates —
 * without having to play dozens of matches by hand.
 */
import { createAiSystem } from '../src/ai/AiController';
import type { AiProfile } from '../src/ai/profiles';
import { AI_PROFILES } from '../src/ai/profiles';
import { loadContent } from '../src/content';
import { Simulation } from '../src/sim/Simulation';

const MATCHES = Number(process.argv[2] ?? 20);
const TIME_LIMIT_SECONDS = 30 * 60;

interface MatchOptions {
  /** Extra starting gold for the player, to see how much an early lead decides. */
  headStart?: number;
  /** Set to false to play on an open field, without towers and outposts. */
  fortifications?: boolean;
}

function play(seed: number, player: AiProfile, enemy: AiProfile, options: MatchOptions = {}) {
  const sim = new Simulation({
    content: loadContent(),
    seed,
    config: { fortifications: options.fortifications ?? true },
    controllers: [createAiSystem('player', player), createAiSystem('enemy', enemy)],
  });
  const world = sim.world;
  world.sides.player.gold += options.headStart ?? 0;

  // Who loses their outpost first — and do they still win?
  let firstToFall: string | null = null;
  world.events.on('outpostDestroyed', ({ outpost }) => (firstToFall ??= outpost.team));
  sim.run(TIME_LIMIT_SECONDS, 1 / 30);
  const winner = world.outcome?.winner ?? null;
  return { world, winner, comeback: firstToFall !== null && winner === firstToFall };
}

function report(player: AiProfile, enemy: AiProfile, options: MatchOptions = {}): void {
  let playerWins = 0;
  let enemyWins = 0;
  let comebacks = 0;
  let totalSeconds = 0;
  let longest = 0;
  let totalUnits = 0;
  for (let seed = 1; seed <= MATCHES; seed++) {
    const { world, winner, comeback } = play(seed, player, enemy, options);
    if (winner === 'player') playerWins++;
    if (winner === 'enemy') enemyWins++;
    if (comeback) comebacks++;
    totalSeconds += world.time;
    longest = Math.max(longest, world.time);
    totalUnits += world.sides.player.stats.unitsDeployed + world.sides.enemy.stats.unitsDeployed;
  }
  const draws = MATCHES - playerWins - enemyWins;
  const minutes = (totalSeconds / MATCHES / 60).toFixed(1);
  console.log(
    `${player.id.padEnd(6)} vs ${enemy.id.padEnd(6)} | wins ${playerWins}-${enemyWins}` +
      ` | unfinished ${draws} | avg ${minutes} min | longest ${(longest / 60).toFixed(0)} min` +
      ` | won after losing the first outpost ${comebacks}` +
      ` | avg units ${(totalUnits / MATCHES).toFixed(0)}`,
  );
}

console.log(`${MATCHES} matches per pairing, time limit ${TIME_LIMIT_SECONDS / 60} min\n`);
const profiles = Object.values(AI_PROFILES);
for (const player of profiles) {
  for (const enemy of profiles) report(player, enemy);
}

// How much does an early lead decide? Equal opponents, but the player starts
// with extra gold. The towers and outposts exist to keep this from being a
// certain win; the open field shows what it would be without them.
const HEAD_START = 250;
const normal = AI_PROFILES.normal;
console.log(`\nNormal mirror where the player starts with ${HEAD_START} extra gold:`);
console.log('with towers and outposts:');
report(normal, normal, { headStart: HEAD_START });
console.log('on an open field:');
report(normal, normal, { headStart: HEAD_START, fortifications: false });
