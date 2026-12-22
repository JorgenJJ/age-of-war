import { describe, expect, it } from 'vitest';
import { aurochsStampede } from '@/content/eras/stone-age/abilities';
import { mammothRider, rockThrower, spearHunter } from '@/content/eras/stone-age/units';
import { buyTurret, useAbility } from '@/sim/commands';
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
    expect(gap).toBeLessThanOrEqual(spearHunter.attack.range);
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

    sim.run(6);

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

describe('stampede ability', () => {
  it('damages every enemy unit once and leaves friends and bases alone', () => {
    const sim = createTestSim();
    const damage = aurochsStampede.params.damage;
    // Far enough apart that nobody gets to fight while the herd passes.
    const friend = spawnUnit(sim.world, 'player', spearHunter, { x: 420 });
    const wounded = spawnUnit(sim.world, 'enemy', spearHunter, { x: 1100 });
    const tough = spawnUnit(sim.world, 'enemy', mammothRider, { x: 1150 });
    wounded.hp = damage - 1;
    useAbility(sim.world, 'player');

    sim.run(7);

    expect(sim.world.abilities).toHaveLength(0);
    expect(friend.hp).toBe(spearHunter.maxHp);
    expect(sim.world.units).not.toContain(wounded);
    expect(tough.hp).toBe(mammothRider.maxHp - damage);
    expect(sim.world.sides.enemy.base.hp).toBe(sim.world.sides.enemy.base.maxHp);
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
