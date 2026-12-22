import { createContentDb } from '@/content/ContentDb';
import { loadContent } from '@/content';
import type { BuildingDef, ContentPack, EraDef, UnitDef } from '@/content/types';
import { stoneAgePack } from '@/content/eras/stone-age';
import type { SimulationOptions } from '@/sim/Simulation';
import { Simulation } from '@/sim/Simulation';

/**
 * A simulation with the real game content and no AI. The field is open — no
 * towers and no outpost walls — unless the test asks for them with
 * `config: { fortifications: true }`, so tests about units are not disturbed
 * by defences shooting at them.
 */
export function createTestSim(options: Partial<SimulationOptions> = {}): Simulation {
  return new Simulation({
    content: loadContent(),
    seed: 42,
    ...options,
    config: { fortifications: false, ...options.config },
  });
}

/** Like `createTestSim`, but with the towers and outposts every real match has. */
export function createFortifiedSim(options: Partial<SimulationOptions> = {}): Simulation {
  return createTestSim({ ...options, config: { ...options.config, fortifications: true } });
}

/** A minimal second era, so era progression can be tested before a real one exists. */
export const testClub: UnitDef = {
  id: 'test-club',
  name: 'Test',
  description: '',
  maxHp: 100,
  speed: 50,
  radius: 8,
  height: 30,
  attack: { kind: 'melee', damage: 10, range: 10, cooldown: 1, windup: 0.3 },
  bounty: { gold: 10, xp: 10 },
};

export const testHall: BuildingDef = {
  id: 'test-hall',
  name: 'Test Hall',
  description: '',
  cost: 50,
  unit: testClub.id,
  count: 2,
};

export const testEra: EraDef = {
  id: 'test-era',
  name: 'Test Era',
  baseHp: 1200,
  buildings: [testHall.id],
  turrets: [],
  evolveXp: 9999,
};

export const testEraPack: ContentPack = {
  eras: [testEra],
  buildings: [testHall],
  units: [testClub],
};

export function contentWithTwoEras() {
  return createContentDb([stoneAgePack, testEraPack]);
}
