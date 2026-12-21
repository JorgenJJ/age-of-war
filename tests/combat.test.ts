import { describe, expect, it } from 'vitest';
import { mammothRider, rockThrower, spearHunter } from '@/content/eras/stone-age/units';
import { buyTurret, useAbility } from '@/sim/commands';
import { spawnUnit } from '@/sim/systems/training';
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

  it('keeps friendly units from overlapping', () => {
    const sim = createTestSim();
    const slow = spawnUnit(sim.world, 'player', mammothRider, 400);
    const fast = spawnUnit(sim.world, 'player', spearHunter, 300);
    sim.run(15);
    const room = slow.x - fast.x - slow.def.radius - fast.def.radius;
    expect(room).toBeGreaterThanOrEqual(sim.world.config.unitSpacing - 0.01);
    expect(room).toBeLessThan(sim.world.config.unitSpacing + 1);
  });
});

describe('fighting', () => {
  it('melee units damage each other and the winner collects the bounty', () => {
    const sim = createTestSim({ config: NO_INCOME });
    const mammoth = spawnUnit(sim.world, 'player', mammothRider, 700);
    spawnUnit(sim.world, 'enemy', spearHunter, 760);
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
    const thrower = spawnUnit(sim.world, 'player', rockThrower, 600);
    const victim = spawnUnit(sim.world, 'enemy', mammothRider, 900);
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
    const intruder = spawnUnit(sim.world, 'enemy', mammothRider, base.frontX + 200);
    const outsider = spawnUnit(sim.world, 'enemy', mammothRider, base.frontX + 1200);
    sim.run(3);
    expect(intruder.hp).toBeLessThan(mammothRider.maxHp);
    expect(outsider.hp).toBe(mammothRider.maxHp);
  });

  it('splash projectiles hurt every unit near the impact', () => {
    const sim = createTestSim({ config: { startingGold: 1000 } });
    buyTurret(sim.world, 'player', 'boulder-sling');
    const base = sim.world.sides.player.base;
    const a = spawnUnit(sim.world, 'enemy', mammothRider, base.frontX + 150);
    const b = spawnUnit(sim.world, 'enemy', mammothRider, base.frontX + 165);
    sim.run(1.5);
    expect(a.hp).toBeLessThan(mammothRider.maxHp);
    expect(b.hp).toBeLessThan(mammothRider.maxHp);
  });
});

describe('stampede ability', () => {
  it('damages every enemy unit once and leaves friends and bases alone', () => {
    const sim = createTestSim();
    const friend = spawnUnit(sim.world, 'player', spearHunter, 500);
    const weak = spawnUnit(sim.world, 'enemy', spearHunter, 1300);
    const tough = spawnUnit(sim.world, 'enemy', mammothRider, 1350);
    useAbility(sim.world, 'player');

    sim.run(10);

    expect(sim.world.abilities).toHaveLength(0);
    expect(friend.hp).toBe(spearHunter.maxHp);
    expect(weak.state).toBe('dying');
    expect(tough.hp).toBe(mammothRider.maxHp - 90);
    expect(sim.world.sides.enemy.base.hp).toBe(sim.world.sides.enemy.base.maxHp);
  });
});

describe('winning', () => {
  it('ends the match when a base is destroyed and freezes the world', () => {
    const sim = createTestSim();
    let winner: string | undefined;
    sim.world.events.on('gameOver', (event) => (winner = event.winner));
    const enemyBase = sim.world.sides.enemy.base;
    spawnUnit(sim.world, 'player', mammothRider, enemyBase.frontX - 60);
    enemyBase.hp = 40;

    sim.run(10);

    expect(sim.world.outcome).toEqual({ winner: 'player' });
    expect(winner).toBe('player');
    const tick = sim.world.tick;
    sim.step(1 / 60);
    expect(sim.world.tick).toBe(tick);
  });
});
