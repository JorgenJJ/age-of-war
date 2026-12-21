import { describe, expect, it } from 'vitest';
import { createAiSystem } from '@/ai/AiController';
import { AI_PROFILES } from '@/ai/profiles';
import { loadContent } from '@/content';
import { Simulation } from '@/sim/Simulation';

function aiVersusAi(seed: number, player = AI_PROFILES.normal, enemy = AI_PROFILES.normal) {
  return new Simulation({
    content: loadContent(),
    seed,
    controllers: [createAiSystem('player', player), createAiSystem('enemy', enemy)],
  });
}

describe('AI opponent', () => {
  it('trains units and fights when left alone', () => {
    const sim = aiVersusAi(1);
    sim.run(180);
    expect(sim.world.sides.enemy.stats.unitsTrained).toBeGreaterThan(2);
    expect(sim.world.sides.player.stats.unitsTrained).toBeGreaterThan(2);
    expect(sim.world.sides.player.stats.kills + sim.world.sides.enemy.stats.kills).toBeGreaterThan(
      0,
    );
  });

  it('produces identical matches for identical seeds', () => {
    const a = aiVersusAi(123);
    const b = aiVersusAi(123);
    a.run(120);
    b.run(120);
    expect(a.world.sides.enemy.gold).toBe(b.world.sides.enemy.gold);
    expect(a.world.units.map((u) => [u.id, u.x, u.hp])).toEqual(
      b.world.units.map((u) => [u.id, u.x, u.hp]),
    );
  });

  it('a hard AI beats an easy AI', () => {
    let hardWins = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const sim = aiVersusAi(seed, AI_PROFILES.easy, AI_PROFILES.hard);
      sim.run(30 * 60, 1 / 30);
      if (sim.world.outcome?.winner === 'enemy') hardWins++;
    }
    expect(hardWins).toBeGreaterThanOrEqual(4);
  });
});
