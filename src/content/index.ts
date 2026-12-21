import { createContentDb } from './ContentDb';
import { stoneAgePack } from './eras/stone-age';
import type { ContentPack } from './types';

/**
 * All content packs in the game, in era progression order.
 *
 * To add an era: create `eras/<name>/` (copy the Stone Age as a template),
 * append its pack here and its art pack in `./art.ts`.
 */
export const CONTENT_PACKS: readonly ContentPack[] = [stoneAgePack];

/** Builds the validated content database used by a match. */
export function loadContent() {
  return createContentDb(CONTENT_PACKS);
}
