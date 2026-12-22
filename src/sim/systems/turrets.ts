import { fireProjectile } from '../combat';
import { emplacements } from '../queries';
import type { System } from '../System';
import type { Team } from '../types';
import { directionOf, TEAMS } from '../types';
import type { Unit, World } from '../world';

/**
 * Defences: the turrets on a base, its built-in tower and the tower of its
 * outpost. Each weapon shoots the enemy unit closest to the structure it
 * stands on, as soon as one is inside its range and it has reloaded.
 */
export const turretSystem: System = {
  name: 'turrets',
  update(world, dt) {
    for (const team of TEAMS) {
      // Looked up lazily, and only once per structure per step.
      const nearestTo = new Map<number, { unit: Unit; distance: number } | undefined>();

      for (const emplacement of emplacements(world, world.sides[team])) {
        const { turret, originX } = emplacement;
        turret.cooldown = Math.max(0, turret.cooldown - dt);
        turret.sinceShot += dt;
        if (turret.cooldown > 0) continue;

        if (!nearestTo.has(originX)) nearestTo.set(originX, findNearestEnemy(world, team, originX));
        const nearest = nearestTo.get(originX);
        if (!nearest || nearest.distance > turret.def.range) continue;

        fireProjectile(world, {
          def: world.content.projectiles.get(turret.def.projectile),
          team,
          damage: turret.def.damage,
          fromX: emplacement.x,
          fromHeight: emplacement.height + 8,
          fromRow: emplacement.row,
          target: nearest.unit,
          bountyShare: turret.def.bountyShare,
        });
        turret.cooldown = turret.def.cooldown;
        turret.sinceShot = 0;
      }
    }
  },
};

/** Closest living enemy unit to a structure of `team`, with its distance from the structure's front edge. */
function findNearestEnemy(
  world: World,
  team: Team,
  frontX: number,
): { unit: Unit; distance: number } | undefined {
  const dir = directionOf(team);
  let best: { unit: Unit; distance: number } | undefined;
  for (const unit of world.units) {
    if (unit.team === team || unit.state === 'dying') continue;
    const distance = Math.max(0, (unit.x - frontX) * dir - unit.def.radius);
    if (!best || distance < best.distance) best = { unit, distance };
  }
  return best;
}
