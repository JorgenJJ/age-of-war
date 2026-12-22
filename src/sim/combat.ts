import type { Team } from './types';
import { opponentOf } from './types';
import { hitHeightOf, isAlive } from './queries';
import { spawnUnit } from './spawn';
import type { Base, Projectile, Target, Unit, World } from './world';
import { BASE_ROW } from './world';
import type { ProjectileDef } from '@/content/types';

/**
 * Damage, death and projectile creation. Every hit point lost in the game goes
 * through {@link damageTarget}, so rewards, statistics, events and the win
 * condition are handled in exactly one place.
 */

/** Applies damage dealt by `attacker`'s side to a unit or base. */
export function damageTarget(world: World, target: Target, amount: number, attacker: Team): void {
  if (amount <= 0 || !isAlive(target) || world.outcome) return;

  target.hp = Math.max(0, target.hp - amount);
  world.events.emit('damaged', {
    target,
    amount,
    x: target.kind === 'unit' ? target.x : target.frontX,
    height: hitHeightOf(world, target),
  });

  if (target.hp > 0) return;
  if (target.kind === 'unit') killUnit(world, target, attacker);
  else destroyBase(world, target);
}

function killUnit(world: World, unit: Unit, killer: Team): void {
  unit.state = 'dying';
  unit.deathTime = 0;
  unit.attackTime = -1;

  // Stronger (higher-level) units are worth proportionally more.
  const gold = Math.round(unit.def.bounty.gold * unit.power);
  const xp = Math.round(unit.def.bounty.xp * unit.power);
  const killerSide = world.sides[killer];
  const ownerSide = world.sides[unit.team];
  killerSide.gold += gold;
  killerSide.xp += xp;
  killerSide.stats.kills++;
  killerSide.stats.goldEarned += gold;
  // Losing units still teaches the loser something: a small catch-up mechanic.
  ownerSide.xp += xp * world.config.xpShareOnLoss;
  ownerSide.stats.losses++;

  world.events.emit('unitDied', { unit, killer, gold, xp });

  // Some units leave another behind: it starts where this one was (in the air,
  // if it was flying) and belongs to the same wave.
  if (unit.def.leaves !== undefined) {
    spawnUnit(world, unit.team, world.content.units.get(unit.def.leaves), {
      x: unit.x,
      row: unit.row,
      wave: unit.wave,
      level: unit.level,
      altitude: unit.altitude,
      counted: false,
    });
  }
}

function destroyBase(world: World, base: Base): void {
  const winner = opponentOf(base.team);
  world.outcome = { winner };
  world.events.emit('baseDestroyed', { base });
  world.events.emit('gameOver', { winner });
}

/** Launches a projectile from a point towards a target. */
export function fireProjectile(
  world: World,
  options: {
    def: ProjectileDef;
    team: Team;
    damage: number;
    fromX: number;
    fromHeight: number;
    /** Depth row of the shooter (visual only). */
    fromRow: number;
    target: Target;
  },
): Projectile {
  const { def, target } = options;
  const toX = target.kind === 'unit' ? target.x : target.frontX;
  const distance = Math.abs(toX - options.fromX);
  const projectile: Projectile = {
    id: world.nextId++,
    def,
    team: options.team,
    damage: options.damage,
    fromX: options.fromX,
    fromHeight: options.fromHeight,
    fromRow: options.fromRow,
    toRow: target.kind === 'unit' ? target.row : BASE_ROW,
    air: target.kind === 'unit' && target.def.flying !== undefined,
    toX,
    toHeight: hitHeightOf(world, target),
    target,
    elapsed: 0,
    // A minimum flight time keeps point-blank shots visible.
    duration: Math.max(0.12, distance / def.speed),
  };
  world.projectiles.push(projectile);
  world.events.emit('projectileFired', { projectile });
  return projectile;
}

/**
 * Where a projectile is right now. `height` is above the ground and includes
 * the flight arc; `angle` is the direction of travel in radians (screen space,
 * y down), handy for rotating arrow-like sprites.
 */
export function projectilePosition(projectile: Projectile): {
  x: number;
  height: number;
  angle: number;
} {
  const t = Math.min(1, projectile.elapsed / projectile.duration);
  const dx = projectile.toX - projectile.fromX;
  const dh = projectile.toHeight - projectile.fromHeight;
  const arcHeight = Math.abs(dx) * projectile.def.arc;
  const x = projectile.fromX + dx * t;
  const height = projectile.fromHeight + dh * t + arcHeight * 4 * t * (1 - t);
  const slope = dh + arcHeight * 4 * (1 - 2 * t);
  return { x, height, angle: Math.atan2(-slope, dx) };
}
