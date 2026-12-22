import { plotColumn, plotRow, producedUnit } from '../queries';
import { spawnUnit } from '../spawn';
import type { System } from '../System';
import { directionOf, TEAMS } from '../types';

/**
 * The heartbeat of the game: at fixed intervals every building on both sides
 * sends out its units, all at once.
 *
 * The wave leaves the base in the formation of the camp: the unit of a
 * building in column 0 starts at the base's front edge, and each further
 * column starts `formationSpacing` behind it. Because a wave marches at a
 * common pace (see `units.ts`), that formation holds until the fighting
 * starts — so *where* a building stands decides whether its unit takes the
 * first blow or arrives behind the others.
 *
 * Players never command units directly: what they build, and where, is the
 * whole game.
 */
export const waveSystem: System = {
  name: 'waves',
  update(world, dt) {
    const wave = world.wave;
    wave.timer -= dt;
    wave.sinceLaunch += dt;
    if (wave.timer > 0) return;

    wave.timer += world.config.waveInterval;
    wave.number++;
    wave.sinceLaunch = 0;

    for (const team of TEAMS) {
      const side = world.sides[team];
      const dir = directionOf(team);
      side.buildings.forEach((building, plot) => {
        if (!building) return;
        const def = producedUnit(world, building);
        const row = plotRow(world, plot);
        const count = building.def.count ?? 1;
        for (let i = 0; i < count; i++) {
          // Several units from one building share its slot, slightly staggered.
          const depth = plotColumn(world, plot) + i / count;
          const x = side.base.frontX - dir * depth * world.config.formationSpacing;
          spawnUnit(world, team, def, { x, row, level: building.level, wave: wave.number });
        }
      });
    }
    world.events.emit('waveLaunched', { number: wave.number });
  },
};
