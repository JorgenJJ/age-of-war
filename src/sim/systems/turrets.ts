import { fireProjectile } from '../combat';
import { turretMountPosition } from '../queries';
import type { System } from '../System';
import { directionOf, TEAMS } from '../types';
import { BASE_ROW } from '../world';
import type { Base, Unit, World } from '../world';

/**
 * Base defences. Each turret shoots the enemy unit closest to its base,
 * as soon as one is inside its range and the turret has reloaded.
 */
export const turretSystem: System = {
  name: 'turrets',
  update(world, dt) {
    for (const team of TEAMS) {
      const base = world.sides[team].base;
      let nearest: { unit: Unit; distance: number } | undefined | null = null;

      base.turrets.forEach((turret, slot) => {
        if (!turret) return;
        turret.cooldown = Math.max(0, turret.cooldown - dt);
        turret.sinceShot += dt;
        if (turret.cooldown > 0) return;

        // Look for a target lazily and only once per base per step.
        if (nearest === null) nearest = findNearestEnemy(world, base);
        if (!nearest || nearest.distance > turret.def.range) return;

        const mount = turretMountPosition(world, base, slot);
        fireProjectile(world, {
          def: world.content.projectiles.get(turret.def.projectile),
          team,
          damage: turret.def.damage,
          fromX: mount.x,
          fromHeight: mount.height + 8,
          fromRow: BASE_ROW,
          target: nearest.unit,
        });
        turret.cooldown = turret.def.cooldown;
        turret.sinceShot = 0;
      });
    }
  },
};

/** Closest living enemy unit, with its distance from the base's front edge. */
function findNearestEnemy(world: World, base: Base): { unit: Unit; distance: number } | undefined {
  const dir = directionOf(base.team);
  let best: { unit: Unit; distance: number } | undefined;
  for (const unit of world.units) {
    if (unit.team === base.team || unit.state === 'dying') continue;
    const distance = Math.max(0, (unit.x - base.frontX) * dir - unit.def.radius);
    if (!best || distance < best.distance) best = { unit, distance };
  }
  return best;
}
