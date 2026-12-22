import { describe, expect, it } from 'vitest';
import { huntersHut, mammothPen, throwersCamp } from '@/content/eras/stone-age/buildings';
import { spearHunter } from '@/content/eras/stone-age/units';
import {
  buildBuilding,
  equipBuilding,
  evolve,
  sellBuilding,
  upgradeBuilding,
} from '@/sim/commands';
import { unitsPerWave } from '@/sim/queries';
import { Simulation } from '@/sim/Simulation';
import { contentWithTwoEras, createTestSim, testClub, testHall } from './helpers';

/** Plenty of gold and a predictable clock: first wave after 5 s, then every 10 s. */
const CONFIG = { startingGold: 10_000, firstWaveDelay: 5, waveInterval: 10 };

describe('waves', () => {
  it('sends nothing out before the first wave and nothing from an empty camp', () => {
    const sim = createTestSim({ config: CONFIG });
    buildBuilding(sim.world, 'player', huntersHut.id);
    sim.run(4.9);
    expect(sim.world.units).toHaveLength(0);
    expect(sim.world.wave.number).toBe(0);

    sim.run(1);
    expect(sim.world.wave.number).toBe(1);
    expect(sim.world.units.map((unit) => unit.team)).toEqual(['player']);
  });

  it('sends one unit per building in every wave', () => {
    const sim = createTestSim({ config: CONFIG });
    buildBuilding(sim.world, 'player', huntersHut.id);
    buildBuilding(sim.world, 'player', throwersCamp.id);
    let launched = 0;
    sim.world.events.on('waveLaunched', () => launched++);

    sim.run(26); // Waves at 5 s, 15 s and 25 s.

    expect(launched).toBe(3);
    expect(sim.world.wave.number).toBe(3);
    expect(sim.world.sides.player.stats.unitsDeployed).toBe(6);
    expect(sim.world.sides.enemy.stats.unitsDeployed).toBe(0);
  });

  it('counts down to the next wave', () => {
    const sim = createTestSim({ config: CONFIG });
    sim.run(7);
    expect(sim.world.wave.timer).toBeCloseTo(8, 1);
    expect(sim.world.wave.sinceLaunch).toBeCloseTo(2, 1);
  });

  it('leaves the base in camp formation: column 0 leads, rows walk side by side', () => {
    const sim = createTestSim({ config: CONFIG });
    const { columns } = sim.world.config.camp;
    const spacing = sim.world.config.formationSpacing;
    buildBuilding(sim.world, 'player', mammothPen.id, 0); // Row 0, column 0.
    buildBuilding(sim.world, 'player', throwersCamp.id, 3); // Row 0, column 3.
    buildBuilding(sim.world, 'player', huntersHut.id, columns + 1); // Row 1, column 1.

    sim.run(5.02);
    const byId = (id: string) => sim.world.units.find((unit) => unit.def.id === id)!;
    const frontX = sim.world.sides.player.base.frontX;
    expect(sim.world.units).toHaveLength(3);
    expect(byId('mammoth-rider').x).toBeCloseTo(frontX, -1);
    expect(byId('spear-hunter').x).toBeCloseTo(frontX - spacing, -1);
    expect(byId('rock-thrower').x).toBeCloseTo(frontX - 3 * spacing, -1);
    expect(byId('mammoth-rider').row).toBe(0);
    expect(byId('spear-hunter').row).toBe(1);

    // The formation holds on the march, although the units have different speeds.
    sim.run(8);
    expect(byId('mammoth-rider').x - byId('spear-hunter').x).toBeCloseTo(spacing, 0);
    expect(byId('mammoth-rider').x - byId('rock-thrower').x).toBeCloseTo(3 * spacing, 0);
  });

  it('mirrors the formation for the enemy', () => {
    const sim = createTestSim({ config: CONFIG });
    buildBuilding(sim.world, 'enemy', huntersHut.id, 0);
    buildBuilding(sim.world, 'enemy', throwersCamp.id, 2);
    sim.run(5.02);
    const [hunter, thrower] = sim.world.units;
    expect(hunter!.x).toBeCloseTo(sim.world.sides.enemy.base.frontX, -1);
    expect(thrower!.x).toBeGreaterThan(hunter!.x);
  });

  it('stops producing from a demolished building', () => {
    const sim = createTestSim({ config: CONFIG });
    buildBuilding(sim.world, 'player', huntersHut.id);
    sim.run(6);
    sellBuilding(sim.world, 'player', 0);
    sim.run(20);
    expect(sim.world.sides.player.stats.unitsDeployed).toBe(1);
  });

  it('sends out stronger, more valuable units from upgraded buildings', () => {
    const sim = createTestSim({ config: CONFIG });
    buildBuilding(sim.world, 'player', huntersHut.id);
    upgradeBuilding(sim.world, 'player', 0);
    buildBuilding(sim.world, 'enemy', huntersHut.id);

    sim.run(6);

    const veteran = sim.world.units.find((unit) => unit.team === 'player');
    const recruit = sim.world.units.find((unit) => unit.team === 'enemy');
    expect(veteran?.level).toBe(2);
    expect(veteran?.maxHp).toBe(spearHunter.maxHp * 1.5);
    expect(veteran?.hp).toBe(veteran?.maxHp);
    expect(recruit?.maxHp).toBe(spearHunter.maxHp);

    // One on one, the veteran wins — and pays the opponent more when it falls.
    sim.run(40);
    expect(sim.world.sides.player.stats.kills).toBeGreaterThan(sim.world.sides.enemy.stats.kills);
  });

  it('sends out the equipped variant once the equipment is bought', () => {
    const sim = createTestSim({ config: { ...CONFIG, startingGold: 10_000 } });
    buildBuilding(sim.world, 'player', huntersHut.id, 0);
    buildBuilding(sim.world, 'player', huntersHut.id, 1);
    equipBuilding(sim.world, 'player', 1);
    upgradeBuilding(sim.world, 'player', 1);

    sim.run(6);

    const [plain, equipped] = sim.world.units;
    expect(plain?.def.id).toBe(huntersHut.unit);
    expect(equipped?.def.id).toBe(huntersHut.equipment?.unit);
    // Equipment and levels stack.
    expect(equipped?.level).toBe(2);
    expect(equipped!.def.attack.damage).toBeGreaterThan(plain!.def.attack.damage);
  });

  it('honours buildings that send several units, and keeps old buildings after evolving', () => {
    const sim = new Simulation({ content: contentWithTwoEras(), config: CONFIG });
    const side = sim.world.sides.player;
    buildBuilding(sim.world, 'player', huntersHut.id);
    side.xp = 4000;
    evolve(sim.world, 'player');
    buildBuilding(sim.world, 'player', testHall.id);
    expect(unitsPerWave(side)).toBe(3);

    sim.run(9);

    const ids = sim.world.units.map((unit) => unit.def.id).sort();
    expect(ids).toEqual(['spear-hunter', testClub.id, testClub.id].sort());
  });
});
