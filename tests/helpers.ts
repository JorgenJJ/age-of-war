import { createContentDb } from '@/content/ContentDb';
import { loadContent } from '@/content';
import type { ContentPack, EraDef, UnitDef } from '@/content/types';
import { stoneAgePack } from '@/content/eras/stone-age';
import type { SimulationOptions } from '@/sim/Simulation';
import { Simulation } from '@/sim/Simulation';

/** A simulation with the real game content and no AI. */
export function createTestSim(options: Partial<SimulationOptions> = {}): Simulation {
  return new Simulation({ content: loadContent(), seed: 42, ...options });
}

/** A minimal second era, so era progression can be tested before a real one exists. */
export const testClub: UnitDef = {
  id: 'test-club',
  name: 'Test',
  description: '',
  cost: 10,
  trainTime: 0.5,
  maxHp: 100,
  speed: 50,
  radius: 8,
  height: 30,
  attack: { kind: 'melee', damage: 10, range: 10, cooldown: 1, windup: 0.3 },
  bounty: { gold: 10, xp: 10 },
};

export const testEra: EraDef = {
  id: 'test-era',
  name: 'Test Era',
  baseHp: 1200,
  units: [testClub.id],
  turrets: [],
  ability: 'aurochs-stampede',
  evolveXp: 9999,
};

export const testEraPack: ContentPack = { eras: [testEra], units: [testClub] };

export function contentWithTwoEras() {
  return createContentDb([stoneAgePack, testEraPack]);
}
