import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@/config/balance';
import { huntersHut } from '@/content/eras/stone-age/buildings';
import {
  buildBuilding,
  buyTurret,
  buyTurretSlot,
  equipBuilding,
  evolve,
  sellBuilding,
  sellTurret,
  upgradeBuilding,
} from '@/sim/commands';
import { Simulation } from '@/sim/Simulation';
import { contentWithTwoEras, createTestSim, testEra, testHall } from './helpers';

describe('buildBuilding', () => {
  it('charges gold and places the building on the first free plot', () => {
    const { world } = createTestSim();
    const gold = world.sides.player.gold;
    expect(buildBuilding(world, 'player', huntersHut.id)).toEqual({ ok: true });
    expect(world.sides.player.gold).toBe(gold - huntersHut.cost);
    expect(world.sides.player.buildings[0]?.def).toBe(huntersHut);
    expect(world.sides.player.buildings[1]).toBeNull();
  });

  it('builds on a chosen plot and refuses an occupied one', () => {
    const { world } = createTestSim({ config: { startingGold: 1000 } });
    expect(buildBuilding(world, 'player', huntersHut.id, 3).ok).toBe(true);
    expect(world.sides.player.buildings[3]?.def).toBe(huntersHut);
    expect(buildBuilding(world, 'player', huntersHut.id, 3)).toEqual({
      ok: false,
      reason: 'no-free-plot',
    });
    expect(buildBuilding(world, 'player', huntersHut.id, 99)).toEqual({
      ok: false,
      reason: 'invalid-plot',
    });
  });

  it('refuses when gold is short, without side effects', () => {
    const { world } = createTestSim({ config: { startingGold: 10 } });
    expect(buildBuilding(world, 'player', huntersHut.id)).toEqual({
      ok: false,
      reason: 'not-enough-gold',
    });
    expect(world.sides.player.gold).toBe(10);
    expect(world.sides.player.buildings.every((building) => building === null)).toBe(true);
  });

  it('refuses when the camp is full', () => {
    const { world } = createTestSim({
      config: { startingGold: 10_000, camp: { ...DEFAULT_CONFIG.camp, rows: 1, columns: 2 } },
    });
    buildBuilding(world, 'player', huntersHut.id);
    buildBuilding(world, 'player', huntersHut.id);
    expect(buildBuilding(world, 'player', huntersHut.id)).toEqual({
      ok: false,
      reason: 'no-free-plot',
    });
  });

  it('refuses unknown buildings and buildings from another era', () => {
    const sim = new Simulation({ content: contentWithTwoEras() });
    expect(buildBuilding(sim.world, 'player', 'nope')).toEqual({ ok: false, reason: 'unknown-id' });
    expect(buildBuilding(sim.world, 'player', testHall.id)).toEqual({
      ok: false,
      reason: 'not-available',
    });
  });
});

describe('sellBuilding', () => {
  it('frees the plot and refunds part of the price', () => {
    const { world } = createTestSim();
    buildBuilding(world, 'player', huntersHut.id);
    const gold = world.sides.player.gold;
    expect(sellBuilding(world, 'player', 0).ok).toBe(true);
    expect(world.sides.player.buildings[0]).toBeNull();
    expect(world.sides.player.gold).toBe(gold + huntersHut.cost * 0.5);
    expect(sellBuilding(world, 'player', 0)).toEqual({ ok: false, reason: 'invalid-plot' });
  });
});

describe('upgradeBuilding', () => {
  it('raises the level for a price that grows with each level, up to the maximum', () => {
    const { world } = createTestSim({ config: { startingGold: 10_000 } });
    const side = world.sides.player;
    expect(world.config.buildingMaxLevel).toBe(3);
    buildBuilding(world, 'player', huntersHut.id);

    let gold = side.gold;
    expect(upgradeBuilding(world, 'player', 0).ok).toBe(true);
    expect(side.buildings[0]?.level).toBe(2);
    expect(side.gold).toBe(gold - huntersHut.cost);

    gold = side.gold;
    expect(upgradeBuilding(world, 'player', 0).ok).toBe(true);
    expect(side.buildings[0]?.level).toBe(3);
    expect(side.gold).toBe(gold - huntersHut.cost * 2);

    expect(upgradeBuilding(world, 'player', 0)).toEqual({ ok: false, reason: 'max-level' });
    expect(upgradeBuilding(world, 'player', 1)).toEqual({ ok: false, reason: 'invalid-plot' });
  });

  it('refuses when gold is short', () => {
    const { world } = createTestSim({ config: { startingGold: huntersHut.cost + 10 } });
    buildBuilding(world, 'player', huntersHut.id);
    expect(upgradeBuilding(world, 'player', 0)).toEqual({ ok: false, reason: 'not-enough-gold' });
    expect(world.sides.player.buildings[0]?.level).toBe(1);
  });

  it('refunds half of everything invested when an upgraded building is sold', () => {
    const { world } = createTestSim({ config: { startingGold: 10_000 } });
    buildBuilding(world, 'player', huntersHut.id);
    upgradeBuilding(world, 'player', 0);
    const gold = world.sides.player.gold;
    sellBuilding(world, 'player', 0);
    expect(world.sides.player.gold).toBe(gold + huntersHut.cost);
  });
});

describe('equipBuilding', () => {
  it('is a one-off purchase on top of the levels', () => {
    const { world } = createTestSim({ config: { startingGold: 10_000 } });
    const side = world.sides.player;
    const equipment = huntersHut.equipment!;
    buildBuilding(world, 'player', huntersHut.id);
    upgradeBuilding(world, 'player', 0);

    const gold = side.gold;
    expect(equipBuilding(world, 'player', 0).ok).toBe(true);
    expect(side.buildings[0]?.equipped).toBe(true);
    expect(side.buildings[0]?.level).toBe(2);
    expect(side.gold).toBe(gold - equipment.cost);

    expect(equipBuilding(world, 'player', 0)).toEqual({ ok: false, reason: 'already-equipped' });
    expect(equipBuilding(world, 'player', 1)).toEqual({ ok: false, reason: 'invalid-plot' });
    expect(side.gold).toBe(gold - equipment.cost);
  });

  it('refuses when gold is short, and for buildings without equipment', () => {
    const sim = new Simulation({
      content: contentWithTwoEras(),
      config: { startingGold: huntersHut.cost + 10 },
    });
    const side = sim.world.sides.player;
    buildBuilding(sim.world, 'player', huntersHut.id);
    expect(equipBuilding(sim.world, 'player', 0)).toEqual({
      ok: false,
      reason: 'not-enough-gold',
    });
    expect(side.buildings[0]?.equipped).toBe(false);

    side.xp = 4000;
    side.gold = 1000;
    evolve(sim.world, 'player');
    buildBuilding(sim.world, 'player', testHall.id, 1);
    expect(equipBuilding(sim.world, 'player', 1)).toEqual({ ok: false, reason: 'no-equipment' });
  });

  it('counts towards the refund when the building is sold', () => {
    const { world } = createTestSim({ config: { startingGold: 10_000 } });
    buildBuilding(world, 'player', huntersHut.id);
    equipBuilding(world, 'player', 0);
    const gold = world.sides.player.gold;
    sellBuilding(world, 'player', 0);
    expect(world.sides.player.gold).toBe(
      gold + Math.floor((huntersHut.cost + huntersHut.equipment!.cost) * 0.5),
    );
  });
});

describe('turrets', () => {
  it('buys into the first free slot and sells for a partial refund', () => {
    const { world } = createTestSim({ config: { startingGold: 1000 } });
    expect(buyTurret(world, 'player', 'javelin-post').ok).toBe(true);
    expect(world.sides.player.base.turrets[0]?.def.id).toBe('javelin-post');
    expect(world.sides.player.gold).toBe(880);

    expect(buyTurret(world, 'player', 'javelin-post')).toEqual({
      ok: false,
      reason: 'no-free-slot',
    });

    expect(sellTurret(world, 'player', 0).ok).toBe(true);
    expect(world.sides.player.base.turrets[0]).toBeNull();
    expect(world.sides.player.gold).toBe(940);
  });

  it('unlocks additional slots up to the configured maximum', () => {
    const { world } = createTestSim({
      config: { startingGold: 1000, turretSlotCosts: [0, 100] },
    });
    expect(world.sides.player.base.turrets).toHaveLength(1);
    expect(buyTurretSlot(world, 'player').ok).toBe(true);
    expect(world.sides.player.base.turrets).toHaveLength(2);
    expect(world.sides.player.gold).toBe(900);
    expect(buyTurretSlot(world, 'player')).toEqual({ ok: false, reason: 'no-free-slot' });
  });
});

describe('evolve: upgrades', () => {
  it('resets every building to level 1 without equipment', () => {
    const sim = new Simulation({ content: contentWithTwoEras(), config: { startingGold: 10_000 } });
    const side = sim.world.sides.player;
    buildBuilding(sim.world, 'player', huntersHut.id);
    buildBuilding(sim.world, 'player', huntersHut.id);
    upgradeBuilding(sim.world, 'player', 0);
    upgradeBuilding(sim.world, 'player', 0);
    equipBuilding(sim.world, 'player', 0);
    equipBuilding(sim.world, 'player', 1);
    side.xp = 4000;

    expect(evolve(sim.world, 'player').ok).toBe(true);

    expect(side.buildings[0]).toMatchObject({ def: huntersHut, level: 1, equipped: false });
    expect(side.buildings[1]).toMatchObject({ def: huntersHut, level: 1, equipped: false });
    // They can be bought again in the new era.
    expect(upgradeBuilding(sim.world, 'player', 0).ok).toBe(true);
    expect(equipBuilding(sim.world, 'player', 0).ok).toBe(true);
  });
});

describe('evolve', () => {
  it('is refused in the final era', () => {
    const { world } = createTestSim();
    world.sides.player.xp = 1e9;
    expect(evolve(world, 'player')).toEqual({ ok: false, reason: 'final-era' });
  });

  it('requires enough experience', () => {
    const sim = new Simulation({ content: contentWithTwoEras() });
    expect(evolve(sim.world, 'player')).toEqual({ ok: false, reason: 'not-enough-xp' });
  });

  it('switches era, keeps relative base health and old buildings, and unlocks new ones', () => {
    const sim = new Simulation({ content: contentWithTwoEras() });
    const side = sim.world.sides.player;
    side.xp = 4000;
    side.gold = 1000;
    side.base.hp = side.base.maxHp / 2;
    buildBuilding(sim.world, 'player', huntersHut.id);

    expect(evolve(sim.world, 'player').ok).toBe(true);
    expect(side.eraId).toBe(testEra.id);
    expect(side.base.maxHp).toBe(testEra.baseHp);
    expect(side.base.hp).toBe(testEra.baseHp / 2);
    expect(buildBuilding(sim.world, 'player', testHall.id).ok).toBe(true);
    expect(buildBuilding(sim.world, 'player', huntersHut.id)).toEqual({
      ok: false,
      reason: 'not-available',
    });
    // Buildings from the previous era keep producing.
    expect(side.buildings[0]?.def).toBe(huntersHut);
    // The opponent is unaffected.
    expect(sim.world.sides.enemy.eraId).toBe('stone-age');
  });
});
