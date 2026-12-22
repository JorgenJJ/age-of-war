import { describe, expect, it } from 'vitest';
import { createAiSystem } from '@/ai/AiController';
import { AI_PROFILES } from '@/ai/profiles';
import { loadContent } from '@/content';
import { plotColumn } from '@/sim/queries';
import { Simulation } from '@/sim/Simulation';

function aiVersusAi(seed: number, player = AI_PROFILES.normal, enemy = AI_PROFILES.normal) {
  return new Simulation({
    content: loadContent(),
    seed,
    controllers: [createAiSystem('player', player), createAiSystem('enemy', enemy)],
  });
}

describe('AI opponent', () => {
  it('builds a camp and fights when left alone', () => {
    const sim = aiVersusAi(1);
    sim.run(180);
    expect(sim.world.sides.enemy.buildings.filter(Boolean).length).toBeGreaterThan(1);
    expect(sim.world.sides.enemy.stats.unitsDeployed).toBeGreaterThan(2);
    expect(sim.world.sides.player.stats.unitsDeployed).toBeGreaterThan(2);
    expect(sim.world.sides.player.stats.kills + sim.world.sides.enemy.stats.kills).toBeGreaterThan(
      0,
    );
  });

  it('buys equipment and levels for its buildings, within the rules', () => {
    let equipped = 0;
    let highest = 1;
    for (const seed of [1, 2, 3]) {
      const sim = aiVersusAi(seed, AI_PROFILES.hard, AI_PROFILES.hard);
      sim.world.events.on('buildingEquipped', () => equipped++);
      for (let step = 0; step < 300 && !sim.world.outcome; step++) {
        sim.run(1);
        for (const team of ['player', 'enemy'] as const) {
          for (const building of sim.world.sides[team].buildings) {
            if (building) highest = Math.max(highest, building.level);
          }
        }
      }
    }
    expect(equipped).toBeGreaterThan(0);
    expect(highest).toBeGreaterThan(1);
    expect(highest).toBeLessThanOrEqual(3);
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

  it('puts ranged units behind melee units when it plans its formation', () => {
    const sim = aiVersusAi(4);
    sim.run(240);
    const { world } = sim;
    const columnsOf = (kind: 'melee' | 'ranged'): number[] =>
      world.sides.enemy.buildings.flatMap((building, plot) =>
        building && world.content.units.get(building.def.unit).attack.kind === kind
          ? [plotColumn(world, plot)]
          : [],
      );
    const mean = (values: number[]): number =>
      values.reduce((sum, value) => sum + value, 0) / values.length;

    const melee = columnsOf('melee');
    const ranged = columnsOf('ranged');
    expect(melee.length).toBeGreaterThan(0);
    expect(ranged.length).toBeGreaterThan(0);
    expect(mean(ranged)).toBeGreaterThan(mean(melee));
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
