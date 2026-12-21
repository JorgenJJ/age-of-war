import { Registry } from '@/core/Registry';
import type { Team } from '../types';
import type { ActiveAbility, World } from '../world';
import { stampedeEffect } from './stampede';

/**
 * The code behind a special ability.
 *
 * An {@link AbilityDef} (data, in `src/content`) names an effect by id and
 * supplies its parameters. The effect creates some private state when the
 * ability is triggered and is then updated every step until it reports that it
 * has finished.
 *
 * To add a new kind of ability: write an `AbilityEffect`, register it below,
 * and give it visuals in the art pack (`ArtPack.abilities`).
 *
 * @typeParam Params - shape of `AbilityDef.params` this effect understands.
 * @typeParam State - the effect's private per-activation state.
 */
export interface AbilityEffect<Params, State> {
  /** Called once when the ability is triggered. Returns the initial state. */
  start(world: World, team: Team, params: Params): State;
  /** Called every step. Return `true` when the effect is over. */
  update(world: World, active: ActiveAbility<State>, dt: number): boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous registry
export const abilityEffects = new Registry<AbilityEffect<any, any>>('ability effect');

abilityEffects.register('stampede', stampedeEffect);
