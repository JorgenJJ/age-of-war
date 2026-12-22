import { damageTarget } from '../combat';
import { hitHeightOf, isAlive } from '../queries';
import type { System } from '../System';
import type { Projectile, Target, Unit, World } from '../world';

/** How close a stray projectile must land to an enemy unit to still hit it. */
const STRAY_HIT_RADIUS = 14;

/**
 * Moves projectiles and resolves their impact.
 *
 * Projectiles home in on their target: while the target lives, the aim point
 * follows it, so a shot at a living target always connects. If the target dies
 * mid-flight the projectile continues to where it last was and only hits a unit
 * that happens to stand there. A shot aimed at a flying unit can only stray
 * into (or splash) other flying units, and a shot at the ground only ground units.
 */
export const projectileSystem: System = {
  name: 'projectiles',
  update(world, dt) {
    if (world.projectiles.length === 0) return;
    const remaining: Projectile[] = [];
    for (const projectile of world.projectiles) {
      const target = projectile.target;
      if (target && isAlive(target)) {
        projectile.toX = target.kind === 'unit' ? target.x : target.frontX;
        projectile.toHeight = hitHeightOf(world, target);
      } else {
        projectile.target = null;
        projectile.toHeight = 0; // Falls to the ground.
      }

      projectile.elapsed += dt;
      if (projectile.elapsed < projectile.duration) {
        remaining.push(projectile);
        continue;
      }
      land(world, projectile);
    }
    world.projectiles = remaining;
  },
};

function land(world: World, projectile: Projectile): void {
  const splash = projectile.def.splashRadius;
  let hit = false;

  if (splash !== undefined) {
    // Area damage: everything near the impact, plus the (possibly larger) direct target.
    const victims = new Set<Target>(enemyUnitsNear(world, projectile, splash));
    if (projectile.target) victims.add(projectile.target);
    for (const victim of victims)
      damageTarget(world, victim, projectile.damage, projectile.team, projectile.bountyShare);
    hit = victims.size > 0;
  } else {
    const victim = projectile.target ?? enemyUnitsNear(world, projectile, STRAY_HIT_RADIUS)[0];
    if (victim) {
      damageTarget(world, victim, projectile.damage, projectile.team, projectile.bountyShare);
      hit = true;
    }
  }

  world.events.emit('projectileLanded', { projectile, hit });
}

function enemyUnitsNear(world: World, projectile: Projectile, radius: number): Unit[] {
  return world.units.filter(
    (unit) =>
      unit.team !== projectile.team &&
      unit.state !== 'dying' &&
      (unit.def.flying !== undefined) === projectile.air &&
      Math.abs(unit.x - projectile.toX) <= radius + unit.def.radius,
  );
}
