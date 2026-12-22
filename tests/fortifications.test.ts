import { describe, expect, it } from 'vitest';
import { createContentDb } from '@/content/ContentDb';
import { stoneAgePack } from '@/content/eras/stone-age';
import { chiefsTower, outpostTower } from '@/content/eras/stone-age/turrets';
import {
  clubHunter,
  lizardRider,
  mammothRider,
  rockThrower,
  spearHunter,
} from '@/content/eras/stone-age/units';
import type { ContentPack, TurretDef } from '@/content/types';
import { damageTarget } from '@/sim/combat';
import { buyTurret, evolve } from '@/sim/commands';
import { emplacements, findTargetFor, frontStructure, waveMultiplier } from '@/sim/queries';
import { spawnUnit } from '@/sim/spawn';
import type { Outpost } from '@/sim/world';
import { createFortifiedSim, createTestSim, testEra, testEraPack } from './helpers';

/** No passive income, so gold changes in these tests come from combat only. */
const NO_INCOME = { passiveGoldPerSecond: 0 };

function outpostOf(sim: ReturnType<typeof createTestSim>, team: 'player' | 'enemy'): Outpost {
  const outpost = sim.world.sides[team].outpost;
  if (!outpost) throw new Error('expected an outpost');
  return outpost;
}

describe('the battlefield', () => {
  it('gives both sides a tower on the base and a walled outpost out on the lane', () => {
    const { world } = createFortifiedSim();
    const { player, enemy } = world.sides;
    const distance = world.config.outpost.distance;

    expect(player.base.tower?.def).toBe(chiefsTower);
    expect(enemy.base.tower?.def).toBe(chiefsTower);
    expect(player.outpost?.tower.def).toBe(outpostTower);
    expect(enemy.outpost?.tower.def).toBe(outpostTower);

    // Mirrored: each outpost stands the same distance in front of its own base.
    expect(player.outpost!.frontX - player.base.frontX).toBe(distance);
    expect(enemy.base.frontX - enemy.outpost!.frontX).toBe(distance);
    expect(player.outpost!.hp).toBe(enemy.outpost!.hp);
    // There is open ground between the two walls.
    expect(enemy.outpost!.frontX - player.outpost!.frontX).toBeGreaterThan(distance);
  });

  it('can be an open field, for tests and experiments', () => {
    const { world } = createTestSim();
    expect(world.sides.player.outpost).toBeNull();
    expect(world.sides.player.base.tower).toBeNull();
    expect(emplacements(world, world.sides.player)).toEqual([]);
  });

  it('has the stronger tower on the base, and both towers pay a reduced bounty', () => {
    const dps = (def: TurretDef) => def.damage / def.cooldown;
    expect(dps(chiefsTower)).toBeGreaterThan(dps(outpostTower));
    expect(chiefsTower.bountyShare).toBeLessThan(1);
    expect(outpostTower.bountyShare).toBeLessThan(1);
  });
});

describe('the outpost wall', () => {
  it('stops ground units, which have to break it down', () => {
    const sim = createFortifiedSim();
    const wall = outpostOf(sim, 'enemy');
    const mammoth = spawnUnit(sim.world, 'player', mammothRider, { x: wall.frontX - 120 });

    expect(frontStructure(sim.world, 'enemy')).toBe(wall);
    expect(findTargetFor(sim.world, mammoth).target).toBe(wall);

    for (let step = 0; step < 100; step++) {
      sim.run(0.1);
      expect(mammoth.x + mammothRider.radius).toBeLessThanOrEqual(wall.frontX + 0.01);
    }
    expect(wall.hp).toBeLessThan(wall.maxHp);
    expect(sim.world.sides.enemy.base.hp).toBe(sim.world.sides.enemy.base.maxHp);
  });

  it('stops flying units too', () => {
    const sim = createFortifiedSim();
    const wall = outpostOf(sim, 'enemy');
    const flyer = spawnUnit(sim.world, 'player', lizardRider, { x: wall.frontX - 200 });

    for (let step = 0; step < 60; step++) {
      sim.run(0.1);
      expect(flyer.x).toBeLessThan(wall.frontX);
    }
    expect(wall.hp).toBeLessThan(wall.maxHp);
  });

  it('shields the base: nothing can target the base while the wall stands', () => {
    const sim = createFortifiedSim();
    const wall = outpostOf(sim, 'enemy');
    // A thrower dropped behind the wall still goes for the wall, never the base.
    const thrower = spawnUnit(sim.world, 'player', rockThrower, { x: wall.frontX - 60 });
    expect(findTargetFor(sim.world, thrower).target).toBe(wall);

    damageTarget(sim.world, wall, wall.maxHp, 'player');
    expect(frontStructure(sim.world, 'enemy')).toBe(sim.world.sides.enemy.base);
    expect(findTargetFor(sim.world, thrower).target).toBe(sim.world.sides.enemy.base);
  });

  it('falls for good, takes its tower with it and opens the way to the base', () => {
    const sim = createFortifiedSim();
    const wall = outpostOf(sim, 'enemy');
    const enemy = sim.world.sides.enemy;
    let fallen = 0;
    sim.world.events.on('outpostDestroyed', ({ outpost }) => {
      expect(outpost).toBe(wall);
      fallen++;
    });
    expect(emplacements(sim.world, enemy).map((e) => e.turret)).toContain(wall.tower);

    damageTarget(sim.world, wall, wall.maxHp + 500, 'player');
    damageTarget(sim.world, wall, 50, 'player'); // hitting the ruin does nothing more

    expect(fallen).toBe(1);
    expect(wall.hp).toBe(0);
    expect(enemy.outpost).toBe(wall); // stays as a ruin
    expect(emplacements(sim.world, enemy).map((e) => e.turret)).not.toContain(wall.tower);
    expect(sim.world.outcome).toBeNull();

    // A unit now walks straight through the ruin and on to the base.
    const unit = spawnUnit(sim.world, 'player', clubHunter, { x: wall.frontX - 30 });
    sim.run(3);
    expect(unit.x).toBeGreaterThan(wall.frontX);
  });

  it('is the same obstacle for both sides', () => {
    const sim = createFortifiedSim();
    const mine = outpostOf(sim, 'player');
    const theirs = outpostOf(sim, 'enemy');
    spawnUnit(sim.world, 'player', mammothRider, { x: theirs.frontX - 150 });
    spawnUnit(sim.world, 'enemy', mammothRider, { x: mine.frontX + 150 });
    sim.run(20);
    expect(mine.hp).toBeLessThan(mine.maxHp);
    expect(mine.hp).toBe(theirs.hp);
    expect(sim.world.units.filter((u) => u.team === 'player').map((u) => u.hp)).toEqual(
      sim.world.units.filter((u) => u.team === 'enemy').map((u) => u.hp),
    );
  });
});

describe('towers', () => {
  it('the outpost tower shoots enemies in front of the wall, but only while the wall stands', () => {
    const sim = createFortifiedSim();
    const wall = outpostOf(sim, 'player');
    const near = spawnUnit(sim.world, 'enemy', mammothRider, { x: wall.frontX + 150 });
    sim.run(2);
    expect(near.hp).toBeLessThan(near.maxHp);

    damageTarget(sim.world, wall, wall.maxHp, 'enemy');
    sim.world.projectiles.length = 0;
    const hpAfterFall = near.hp;
    // Still far outside the reach of the tower on the base.
    expect(near.x - sim.world.sides.player.base.frontX).toBeGreaterThan(chiefsTower.range + 20);
    sim.run(0.5);
    expect(near.hp).toBe(hpAfterFall);
  });

  it('the tower on the base shoots without anything having been bought', () => {
    const sim = createFortifiedSim();
    const base = sim.world.sides.player.base;
    damageTarget(sim.world, outpostOf(sim, 'player'), 9999, 'enemy');
    const intruder = spawnUnit(sim.world, 'enemy', mammothRider, { x: base.frontX + 150 });
    sim.run(3);
    expect(base.turrets.every((slot) => slot === null)).toBe(true);
    expect(intruder.hp).toBeLessThan(intruder.maxHp - chiefsTower.damage);
  });

  it('reach the flyers that melee units cannot touch', () => {
    const sim = createFortifiedSim();
    const wall = outpostOf(sim, 'player');
    const flyer = spawnUnit(sim.world, 'enemy', lizardRider, { x: wall.frontX + 150 });
    sim.run(3);
    expect(flyer.hp).toBeLessThan(flyer.maxHp);
  });

  it('pay only part of the gold for their kills, but all of the experience', () => {
    const sim = createFortifiedSim({ config: NO_INCOME });
    const side = sim.world.sides.player;
    const gold = side.gold;
    const victim = spawnUnit(sim.world, 'enemy', spearHunter, {
      x: outpostOf(sim, 'player').frontX + 150,
    });
    sim.run(12);

    expect(victim.state).toBe('dying');
    expect(side.stats.kills).toBe(1);
    const share = outpostTower.bountyShare ?? 1;
    expect(share).toBe(0.5);
    expect(side.gold - gold).toBe(Math.round(spearHunter.bounty.gold * share));
    expect(side.xp).toBe(spearHunter.bounty.xp);
  });

  it('do not reduce the bounty for kills made by units', () => {
    const sim = createFortifiedSim({ config: NO_INCOME });
    const side = sim.world.sides.player;
    const gold = side.gold;
    // Mid-field, out of reach of every tower.
    const middle = sim.world.config.worldWidth / 2;
    spawnUnit(sim.world, 'player', mammothRider, { x: middle - 20 });
    spawnUnit(sim.world, 'enemy', spearHunter, { x: middle + 20 });
    sim.run(12);
    expect(side.stats.kills).toBe(1);
    expect(side.gold - gold).toBe(spearHunter.bounty.gold);
  });

  it('bought turrets still pay the full bounty', () => {
    const sim = createTestSim({ config: { ...NO_INCOME, startingGold: 1000 } });
    const side = sim.world.sides.player;
    expect(buyTurret(sim.world, 'player', 'javelin-post').ok).toBe(true);
    const gold = side.gold;
    const victim = spawnUnit(sim.world, 'enemy', rockThrower, { x: side.base.frontX + 150 });
    // Held in place, so that it is the turret that brings it down.
    for (let step = 0; step < 200 && victim.state !== 'dying'; step++) {
      sim.run(0.1);
      victim.x = side.base.frontX + 150;
    }
    expect(victim.state).toBe('dying');
    expect(side.gold - gold).toBe(rockThrower.bounty.gold);
  });
});

describe('fortifications and eras', () => {
  const nextTower: TurretDef = {
    ...chiefsTower,
    id: 'test-tower',
    name: 'Test tower',
    damage: 99,
  };
  const fortifiedEra = {
    ...testEra,
    id: 'test-fortified-era',
    baseTower: nextTower.id,
    outpost: { hp: 2000, tower: nextTower.id },
  };
  const pack: ContentPack = {
    ...testEraPack,
    eras: [fortifiedEra],
    turrets: [nextTower],
  };

  it('evolving replaces the towers and strengthens a standing wall', () => {
    const sim = createFortifiedSim({ content: createContentDb([stoneAgePack, pack]) });
    const side = sim.world.sides.player;
    const wall = outpostOf(sim, 'player');
    wall.hp = wall.maxHp / 2;
    side.xp = 99999;

    expect(evolve(sim.world, 'player').ok).toBe(true);
    expect(side.base.tower?.def).toBe(nextTower);
    expect(wall.tower.def).toBe(nextTower);
    expect(wall.maxHp).toBe(2000);
    expect(wall.hp).toBe(1000);
  });

  it('evolving does not rebuild a wall that has fallen', () => {
    const sim = createFortifiedSim({ content: createContentDb([stoneAgePack, pack]) });
    const side = sim.world.sides.player;
    const wall = outpostOf(sim, 'player');
    damageTarget(sim.world, wall, 9999, 'enemy');
    side.xp = 99999;

    expect(evolve(sim.world, 'player').ok).toBe(true);
    expect(wall.hp).toBe(0);
    expect(frontStructure(sim.world, 'player')).toBe(side.base);
    expect(side.base.tower?.def).toBe(nextTower);
  });

  it('rejects an era whose towers do not exist', () => {
    const broken: ContentPack = {
      ...testEraPack,
      eras: [{ ...testEra, id: 'broken-era', baseTower: 'no-such-tower' }],
    };
    expect(() => createContentDb([stoneAgePack, broken])).toThrow(/no-such-tower/);
    const brokenOutpost: ContentPack = {
      ...testEraPack,
      eras: [{ ...testEra, id: 'broken-era', outpost: { hp: 10, tower: 'no-such-tower' } }],
    };
    expect(() => createContentDb([stoneAgePack, brokenOutpost])).toThrow(/no-such-tower/);
  });
});

describe('late-game escalation', () => {
  it('leaves the early waves alone and then hardens every wave a little', () => {
    const { world } = createTestSim({ config: { escalation: { fromWave: 5, perWave: 0.1 } } });
    expect(waveMultiplier(world, 1)).toBe(1);
    expect(waveMultiplier(world, 4)).toBe(1);
    expect(waveMultiplier(world, 5)).toBeCloseTo(1.1);
    expect(waveMultiplier(world, 9)).toBeCloseTo(1.5);
  });

  it('makes late units tougher and harder-hitting without changing what they are worth', () => {
    const sim = createTestSim({
      config: { ...NO_INCOME, escalation: { fromWave: 5, perWave: 0.1 } },
    });
    const early = spawnUnit(sim.world, 'enemy', spearHunter, { x: 1000, wave: 1 });
    const late = spawnUnit(sim.world, 'enemy', spearHunter, { x: 1000, wave: 9 });
    expect(early.maxHp).toBe(spearHunter.maxHp);
    expect(late.maxHp).toBe(Math.round(spearHunter.maxHp * 1.5));
    expect(late.power).toBeCloseTo(1.5);

    const gold = sim.world.sides.player.gold;
    damageTarget(sim.world, late, 9999, 'player');
    expect(sim.world.sides.player.gold - gold).toBe(spearHunter.bounty.gold);
  });

  it('does not strengthen towers or walls, so defences fade as the match goes on', () => {
    const sim = createFortifiedSim({ config: { escalation: { fromWave: 1, perWave: 1 } } });
    const wall = outpostOf(sim, 'player');
    sim.world.wave.number = 20;
    const attacker = spawnUnit(sim.world, 'enemy', mammothRider, { x: wall.frontX + 150 });
    expect(attacker.maxHp).toBeGreaterThan(mammothRider.maxHp * 10);
    sim.run(2);
    // The tower still hits for its plain damage.
    const hits = (attacker.maxHp - attacker.hp) / outpostTower.damage;
    expect(hits).toBeGreaterThan(0);
    expect(Number.isInteger(hits)).toBe(true);
  });
});
