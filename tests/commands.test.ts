import { describe, expect, it } from 'vitest';
import {
  buyTurret,
  buyTurretSlot,
  evolve,
  sellTurret,
  trainUnit,
  useAbility,
} from '@/sim/commands';
import { Simulation } from '@/sim/Simulation';
import { contentWithTwoEras, createTestSim, testClub, testEra } from './helpers';

describe('trainUnit', () => {
  it('charges gold and queues the unit', () => {
    const { world } = createTestSim();
    const gold = world.sides.player.gold;
    expect(trainUnit(world, 'player', 'spear-hunter')).toEqual({ ok: true });
    expect(world.sides.player.gold).toBe(gold - 25);
    expect(world.sides.player.queue).toHaveLength(1);
  });

  it('refuses when gold is short, without side effects', () => {
    const { world } = createTestSim({ config: { startingGold: 10 } });
    expect(trainUnit(world, 'player', 'spear-hunter')).toEqual({
      ok: false,
      reason: 'not-enough-gold',
    });
    expect(world.sides.player.gold).toBe(10);
    expect(world.sides.player.queue).toHaveLength(0);
  });

  it('limits the queue length', () => {
    const { world } = createTestSim({ config: { startingGold: 10_000, maxQueueLength: 2 } });
    trainUnit(world, 'player', 'spear-hunter');
    trainUnit(world, 'player', 'spear-hunter');
    expect(trainUnit(world, 'player', 'spear-hunter')).toEqual({ ok: false, reason: 'queue-full' });
  });

  it('refuses unknown units and units from another era', () => {
    const sim = new Simulation({ content: contentWithTwoEras() });
    expect(trainUnit(sim.world, 'player', 'nope')).toEqual({ ok: false, reason: 'unknown-id' });
    expect(trainUnit(sim.world, 'player', testClub.id)).toEqual({
      ok: false,
      reason: 'not-available',
    });
  });

  it('spawns the unit at the base front after its training time', () => {
    const sim = createTestSim();
    trainUnit(sim.world, 'player', 'spear-hunter');
    sim.run(1.5);
    expect(sim.world.units).toHaveLength(0);
    sim.run(0.2);
    expect(sim.world.units).toHaveLength(1);
    expect(sim.world.units[0]?.team).toBe('player');
    expect(sim.world.sides.player.queue).toHaveLength(0);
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

describe('useAbility', () => {
  it('starts the effect and goes on cooldown', () => {
    const { world } = createTestSim();
    expect(useAbility(world, 'player').ok).toBe(true);
    expect(world.abilities).toHaveLength(1);
    expect(world.sides.player.abilityCooldown).toBeGreaterThan(0);
    expect(useAbility(world, 'player')).toEqual({ ok: false, reason: 'on-cooldown' });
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

  it('switches era, keeps relative base health and unlocks the new roster', () => {
    const sim = new Simulation({ content: contentWithTwoEras() });
    const side = sim.world.sides.player;
    side.xp = 4000;
    side.base.hp = side.base.maxHp / 2;

    expect(evolve(sim.world, 'player').ok).toBe(true);
    expect(side.eraId).toBe(testEra.id);
    expect(side.base.maxHp).toBe(testEra.baseHp);
    expect(side.base.hp).toBe(testEra.baseHp / 2);
    expect(trainUnit(sim.world, 'player', testClub.id).ok).toBe(true);
    expect(trainUnit(sim.world, 'player', 'spear-hunter')).toEqual({
      ok: false,
      reason: 'not-available',
    });
    // The opponent is unaffected.
    expect(sim.world.sides.enemy.eraId).toBe('stone-age');
  });
});
