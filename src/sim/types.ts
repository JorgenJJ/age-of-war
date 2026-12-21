/**
 * Fundamental simulation vocabulary shared by every layer.
 *
 * The battlefield is one-dimensional: everything lives on a single lane and is
 * positioned by an `x` coordinate in *world units* (0 = far left). The player's
 * base is on the left and attacks towards +x; the enemy mirrors that.
 */

/** The two sides of a match. */
export type Team = 'player' | 'enemy';

export const TEAMS: readonly Team[] = ['player', 'enemy'];

export function opponentOf(team: Team): Team {
  return team === 'player' ? 'enemy' : 'player';
}

/** Marching direction along the lane: +1 for the player, -1 for the enemy. */
export function directionOf(team: Team): 1 | -1 {
  return team === 'player' ? 1 : -1;
}
