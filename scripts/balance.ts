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

function play(seed: number, player: AiProfile, enemy: AiProfile) {
  const sim = new Simulation({
    content: loadContent(),
    seed,
    controllers: [createAiSystem('player', player), createAiSystem('enemy', enemy)],
  });
  sim.run(TIME_LIMIT_SECONDS, 1 / 30);
  return sim.world;
}

function report(player: AiProfile, enemy: AiProfile): void {
  let playerWins = 0;
  let enemyWins = 0;
  let totalSeconds = 0;
  let totalUnits = 0;
  for (let seed = 1; seed <= MATCHES; seed++) {
    const world = play(seed, player, enemy);
    if (world.outcome?.winner === 'player') playerWins++;
    if (world.outcome?.winner === 'enemy') enemyWins++;
    totalSeconds += world.time;
    totalUnits += world.sides.player.stats.unitsDeployed + world.sides.enemy.stats.unitsDeployed;
  }
  const draws = MATCHES - playerWins - enemyWins;
  const minutes = (totalSeconds / MATCHES / 60).toFixed(1);
  console.log(
    `${player.id.padEnd(6)} vs ${enemy.id.padEnd(6)} | wins ${playerWins}-${enemyWins}` +
      ` | unfinished ${draws} | avg ${minutes} min | avg units ${(totalUnits / MATCHES).toFixed(0)}`,
  );
}

console.log(`${MATCHES} matches per pairing, time limit ${TIME_LIMIT_SECONDS / 60} min\n`);
const profiles = Object.values(AI_PROFILES);
for (const player of profiles) {
  for (const enemy of profiles) report(player, enemy);
}
