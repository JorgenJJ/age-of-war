import { describe, expect, it } from 'vitest';
import {
  armouredMammoth,
  clubHunter,
  groundedRider,
  hideWingRider,
  lizardRider,
  mammothRider,
  rockThrower,
  sackThrower,
  spearHunter,
} from '@/content/eras/stone-age/units';
import { Rng } from '@/core/rng';
import { canReach, findTargetFor, livingUnits } from '@/sim/queries';
import { buyTurret } from '@/sim/commands';
import { spawnUnit } from '@/sim/spawn';
import { createTestSim } from './helpers';

/** No passive income, so gold changes in these tests come from combat only. */
const NO_INCOME = { passiveGoldPerSecond: 0 };

describe('unit movement', () => {
  it('marches towards the enemy base and stops in attack range', () => {
    const sim = createTestSim();
    const unit = spawnUnit(sim.world, 'player', spearHunter);
    const startX = unit.x;
    sim.run(2);
    expect(unit.x).toBeCloseTo(startX + spearHunter.speed * 2, 0);

    sim.run(60);
    const enemyBase = sim.world.sides.enemy.base;
    const gap = enemyBase.frontX - unit.x - spearHunter.radius;
    // (A hair of slack: units stop within the simulation's reach tolerance.)
    expect(gap).toBeLessThanOrEqual(spearHunter.attack.range + 0.01);
    expect(gap).toBeGreaterThanOrEqual(0);
  });

  it('keeps a wave together: everyone marches at the pace of its slowest member', () => {
    const sim = createTestSim();
    const slow = spawnUnit(sim.world, 'player', mammothRider, { x: 500, wave: 1 });
    const fast = spawnUnit(sim.world, 'player', spearHunter, { x: 474, wave: 1 });
    const other = spawnUnit(sim.world, 'player', spearHunter, { x: 474, wave: 2 });
    sim.run(5);
    // Same wave: the hunter holds its place behind the mammoth.
    expect(slow.x - fast.x).toBeCloseTo(26, 1);
    // A hunter from another wave is not held back.
    expect(other.x).toBeGreaterThan(fast.x + 50);

    // When the slow one is gone, the rest speed up.
    slow.hp = 0;
    slow.state = 'dying';
    const before = fast.x;
    sim.run(1);
    expect(fast.x - before).toBeCloseTo(spearHunter.speed, 0);
  });

  it('lets friendly units stand together, so several can fight the same enemy at once', () => {
    const sim = createTestSim();
    const a = spawnUnit(sim.world, 'player', spearHunter, { x: 700 });
    const b = spawnUnit(sim.world, 'player', spearHunter, { x: 690, row: 1 });
    const mammoth = spawnUnit(sim.world, 'enemy', mammothRider, { x: 760 });
    sim.run(4);
    expect(a.state === 'attack' || a.cooldown > 0).toBe(true);
    expect(b.state === 'attack' || b.cooldown > 0).toBe(true);
    // Two hunters have each landed several blows.
    expect(mammoth.hp).toBeLessThanOrEqual(mammothRider.maxHp - 4 * spearHunter.attack.damage);
  });
});

describe('fighting', () => {
  it('melee units damage each other and the winner collects the bounty', () => {
    const sim = createTestSim({ config: NO_INCOME });
    const mammoth = spawnUnit(sim.world, 'player', mammothRider, { x: 700 });
    spawnUnit(sim.world, 'enemy', spearHunter, { x: 760 });
    const goldBefore = sim.world.sides.player.gold;

    sim.run(8);

    expect(sim.world.units).toEqual([mammoth]);
    expect(mammoth.hp).toBeLessThan(mammothRider.maxHp);
    expect(sim.world.sides.player.gold).toBe(goldBefore + spearHunter.bounty.gold);
    expect(sim.world.sides.player.xp).toBe(spearHunter.bounty.xp);
    // The loser gets a share of the XP as consolation.
    expect(sim.world.sides.enemy.xp).toBeCloseTo(
      spearHunter.bounty.xp * sim.world.config.xpShareOnLoss,
    );
    expect(sim.world.sides.player.stats.kills).toBe(1);
    expect(sim.world.sides.enemy.stats.losses).toBe(1);
  });

  it('ranged units attack from a distance with projectiles', () => {
    const sim = createTestSim();
    const thrower = spawnUnit(sim.world, 'player', rockThrower, { x: 600 });
    const victim = spawnUnit(sim.world, 'enemy', mammothRider, { x: 900 });
    let fired = 0;
    sim.world.events.on('projectileFired', () => fired++);

    sim.run(4);

    expect(fired).toBeGreaterThan(0);
    expect(victim.hp).toBeLessThan(mammothRider.maxHp);
    // The thrower opened fire before the mammoth reached it.
    expect(thrower.hp).toBe(rockThrower.maxHp);
  });

  it('turrets shoot enemies that come within range', () => {
    const sim = createTestSim({ config: { startingGold: 1000 } });
    buyTurret(sim.world, 'player', 'javelin-post');
    const base = sim.world.sides.player.base;
    const intruder = spawnUnit(sim.world, 'enemy', mammothRider, { x: base.frontX + 200 });
    const outsider = spawnUnit(sim.world, 'enemy', mammothRider, { x: base.frontX + 1200 });
    sim.run(3);
    expect(intruder.hp).toBeLessThan(mammothRider.maxHp);
    expect(outsider.hp).toBe(mammothRider.maxHp);
  });

  it('splash projectiles hurt every unit near the impact', () => {
    const sim = createTestSim({ config: { startingGold: 1000 } });
    buyTurret(sim.world, 'player', 'boulder-sling');
    const base = sim.world.sides.player.base;
    const a = spawnUnit(sim.world, 'enemy', mammothRider, { x: base.frontX + 150 });
    const b = spawnUnit(sim.world, 'enemy', mammothRider, { x: base.frontX + 165 });
    sim.run(1.5);
    expect(a.hp).toBeLessThan(mammothRider.maxHp);
    expect(b.hp).toBeLessThan(mammothRider.maxHp);
  });
});

describe('fairness and robustness', () => {
  it('never leaves a unit standing just outside its range', () => {
    // Regression: a unit walks up to exactly its attack range, and rounding
    // could leave it a hair short — idle forever, staring at its target.
    const defs = [spearHunter, rockThrower, mammothRider, lizardRider];
    const rng = new Rng(7);
    const stuck: string[] = [];
    for (let match = 0; match < 120; match++) {
      const sim = createTestSim({ config: { firstWaveDelay: 1e9 } });
      const world = sim.world;
      for (let i = 0; i < 2; i++) {
        spawnUnit(world, 'player', rng.pick(defs), { x: 402 + rng.range(0, 200), wave: 1 });
        spawnUnit(world, 'enemy', rng.pick(defs), { x: 1158 - rng.range(0, 200), wave: 1 });
      }
      const waiting = new Map<number, number>();
      for (let step = 0; step < 60 * 40 && !world.outcome; step++) {
        sim.step(1 / 60);
        for (const unit of world.units) {
          if (unit.state === 'dying') continue;
          // A unit that is ready to strike has no reason to stand still: it
          // either attacks or walks towards its target.
          const idleOutOfRange = unit.state === 'idle' && unit.cooldown === 0;
          const steps = idleOutOfRange ? (waiting.get(unit.id) ?? 0) + 1 : 0;
          waiting.set(unit.id, steps);
          if (steps === 60) stuck.push(`match ${match}: ${unit.def.id}`);
        }
      }
    }
    expect(stuck).toEqual([]);
  });

  it('gives neither side of a mirror match an edge', () => {
    const sim = createTestSim({ config: { firstWaveDelay: 1e9 } });
    const world = sim.world;
    const middle = world.config.worldWidth / 2;
    for (const [def, back] of [
      [spearHunter, 0],
      [spearHunter, 20],
      [mammothRider, 40],
      [rockThrower, 90],
      [lizardRider, 110],
    ] as const) {
      spawnUnit(world, 'player', def, { x: middle - 200 - back, wave: 1 });
      spawnUnit(world, 'enemy', def, { x: middle + 200 + back, wave: 1 });
    }
    for (let step = 0; step < 60 * 30; step++) {
      sim.step(1 / 60);
      const health = (team: 'player' | 'enemy'): number[] =>
        livingUnits(world, team)
          .map((unit) => unit.hp)
          .sort((a, b) => a - b);
      expect(health('player')).toEqual(health('enemy'));
    }
    expect(world.sides.player.stats.kills).toBeGreaterThan(0);
    expect(world.sides.player.stats.kills).toBe(world.sides.enemy.stats.kills);
  });
});

describe('flying units', () => {
  it('are out of reach of melee units, which walk on underneath them', () => {
    const sim = createTestSim({ config: { firstWaveDelay: 1e9 } });
    const lizard = spawnUnit(sim.world, 'enemy', lizardRider, { x: 900 });
    const hunter = spawnUnit(sim.world, 'player', spearHunter, { x: 700 });
    const mammoth = spawnUnit(sim.world, 'player', mammothRider, { x: 880 });
    expect(lizard.altitude).toBe(lizardRider.flying?.altitude);

    sim.run(8);

    expect(lizard.hp).toBe(lizardRider.maxHp);
    // The lizard has been busy, and the hunter is past it on the way to the base.
    expect(hunter.hp + mammoth.hp).toBeLessThan(spearHunter.maxHp + mammothRider.maxHp);
    expect(hunter.x).toBeGreaterThan(lizard.x);
  });

  it('cannot be hit by any melee unit, not even by a sweeping blow meant for someone else', () => {
    for (const attacker of [spearHunter, clubHunter, mammothRider, armouredMammoth]) {
      expect(attacker.attack.kind).toBe('melee');
      const sim = createTestSim({ config: { firstWaveDelay: 1e9 } });
      const world = sim.world;
      // The flyers hover right on top of a ground unit that is being fought.
      const victim = spawnUnit(world, 'enemy', mammothRider, { x: 900 });
      const lizards = [
        spawnUnit(world, 'enemy', lizardRider, { x: 880 }),
        spawnUnit(world, 'enemy', hideWingRider, { x: 900 }),
      ];
      for (const unit of [victim, ...lizards]) unit.cooldown = 1e9; // Nobody strikes back.
      const striker = spawnUnit(world, 'player', attacker, { x: 850 });

      expect(canReach(attacker.attack, lizards[0]!)).toBe(false);
      expect(findTargetFor(world, striker).target).toBe(victim);
      sim.run(6);

      expect(victim.hp).toBeLessThan(mammothRider.maxHp);
      expect(lizards[0]!.hp).toBe(lizardRider.maxHp);
      expect(lizards[1]!.hp).toBe(hideWingRider.maxHp);
    }
  });

  it('can be brought down by ranged units and turrets', () => {
    const sim = createTestSim({ config: { firstWaveDelay: 1e9 } });
    const lizard = spawnUnit(sim.world, 'enemy', lizardRider, { x: 900 });
    spawnUnit(sim.world, 'player', rockThrower, { x: 760 });
    spawnUnit(sim.world, 'player', rockThrower, { x: 760 });
    sim.run(6);
    expect(lizard.state).toBe('dying');

    const defended = createTestSim({ config: { firstWaveDelay: 1e9, startingGold: 1000 } });
    buyTurret(defended.world, 'player', 'javelin-post');
    const raider = spawnUnit(defended.world, 'enemy', lizardRider, {
      x: defended.world.sides.player.base.frontX + 150,
    });
    defended.run(4);
    expect(raider.hp).toBeLessThan(lizardRider.maxHp);
  });

  it('leaves its rider behind when equipped: he drops down and fights on, on foot', () => {
    const sim = createTestSim({ config: { firstWaveDelay: 1e9 } });
    const world = sim.world;
    const lizard = spawnUnit(world, 'enemy', hideWingRider, { x: 900, level: 2, row: 1, wave: 3 });
    const deployed = world.sides.enemy.stats.unitsDeployed;
    lizard.hp = 1;
    spawnUnit(world, 'player', rockThrower, { x: 760 });

    sim.run(1.2);

    const rider = world.units.find((unit) => unit.def === groundedRider);
    expect(lizard.state).toBe('dying');
    expect(rider).toMatchObject({ team: 'enemy', x: lizard.x, level: 2, row: 1, wave: 3 });
    // Still in the air, and helpless until he lands.
    expect(rider!.altitude).toBeGreaterThan(0);
    expect(rider!.altitude).toBeLessThan(hideWingRider.flying!.altitude);
    expect(rider!.state).toBe('idle');
    // He is half a rock thrower, and not a fresh recruit in the statistics.
    expect(groundedRider.maxHp).toBeLessThanOrEqual(rockThrower.maxHp / 2);
    expect(groundedRider.attack.damage).toBe(rockThrower.attack.damage / 2);
    expect(world.sides.enemy.stats.unitsDeployed).toBe(deployed);

    sim.run(1);
    expect(rider!.altitude).toBe(0);
    // An ordinary lizard rider leaves nobody.
    expect(lizardRider.leaves).toBeUndefined();
  });
});

describe('skirmishers', () => {
  it('close up behind the front line, while ordinary throwers hang back at full range', () => {
    const sim = createTestSim({ config: { firstWaveDelay: 1e9 } });
    const world = sim.world;
    const target = spawnUnit(world, 'enemy', mammothRider, { x: 900 });
    target.cooldown = 1e9; // A punching bag: it never strikes back.
    const front = spawnUnit(world, 'player', mammothRider, { x: 700 });
    front.cooldown = 1e9;
    const plain = spawnUnit(world, 'player', rockThrower, { x: 560 });
    const sack = spawnUnit(world, 'player', sackThrower, { x: 560 });

    sim.run(6);

    const gapToTarget = (x: number): number => target.x - x - mammothRider.radius - 9;
    expect(gapToTarget(plain.x)).toBeCloseTo(rockThrower.attack.range, 0);
    // The skirmisher stands a fixed gap behind the mammoth in front of it.
    const follow = sackThrower.skirmish!.follow;
    expect(front.x - mammothRider.radius - (sack.x + sackThrower.radius)).toBeCloseTo(follow, 0);
    expect(sack.x).toBeGreaterThan(plain.x + 30);
  });

  it('throw while they walk', () => {
    const sim = createTestSim({ config: { firstWaveDelay: 1e9 } });
    const world = sim.world;
    const target = spawnUnit(world, 'enemy', mammothRider, { x: 900 });
    target.cooldown = 1e9;
    const front = spawnUnit(world, 'player', mammothRider, { x: 780 });
    front.cooldown = 1e9;
    const sack = spawnUnit(world, 'player', sackThrower, { x: 700 });

    let movedWhileAttacking = false;
    for (let step = 0; step < 60 * 3; step++) {
      sim.step(1 / 60);
      if (sack.state === 'attack' && sack.moving) movedWhileAttacking = true;
    }
    expect(movedWhileAttacking).toBe(true);
    expect(target.hp).toBeLessThan(mammothRider.maxHp);
  });

  it('stop at full range when nobody is in front of them', () => {
    const sim = createTestSim({ config: { firstWaveDelay: 1e9 } });
    const enemyBase = sim.world.sides.enemy.base;
    const sack = spawnUnit(sim.world, 'player', sackThrower, { x: enemyBase.frontX - 300 });
    sim.run(8);
    const gap = enemyBase.frontX - sack.x - sackThrower.radius;
    expect(gap).toBeCloseTo(sackThrower.attack.range, 0);
    expect(enemyBase.hp).toBeLessThan(enemyBase.maxHp);
  });
});

describe('winning', () => {
  it('ends the match when a base is destroyed and freezes the world', () => {
    const sim = createTestSim();
    let winner: string | undefined;
    sim.world.events.on('gameOver', (event) => (winner = event.winner));
    const enemyBase = sim.world.sides.enemy.base;
    spawnUnit(sim.world, 'player', mammothRider, { x: enemyBase.frontX - 60 });
    enemyBase.hp = 40;

    sim.run(10);

    expect(sim.world.outcome).toEqual({ winner: 'player' });
    expect(winner).toBe('player');
    const tick = sim.world.tick;
    sim.step(1 / 60);
    expect(sim.world.tick).toBe(tick);
  });
});
