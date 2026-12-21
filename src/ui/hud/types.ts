import type { ArtLibrary } from '@/render/art';
import type { CommandResult } from '@/sim/commands';
import type { World } from '@/sim/world';

/**
 * A self-contained piece of the HUD.
 *
 * Each part builds its own DOM once and refreshes it in `update`, which is
 * called every frame — so `update` must only touch the DOM when something
 * actually changed (see `setText`/`setClass`). To add a HUD feature, write a
 * part and mount it in `Hud.ts`.
 */
export interface HudPart {
  readonly element: HTMLElement;
  update(world: World): void;
}

/** What HUD parts need from their surroundings. */
export interface HudContext {
  readonly world: World;
  readonly art: ArtLibrary;
  /**
   * Runs a player command and shows feedback if it is refused. All player
   * input goes through here.
   */
  issue(command: () => CommandResult): void;
}
