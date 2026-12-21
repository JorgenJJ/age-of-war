import type { ArtPack } from '@/render/art';
import { ArtLibrary } from '@/render/art';
import { stoneAgeArt } from './eras/stone-age/art';

/**
 * All art packs in the game. Kept separate from `./index.ts` so that the
 * simulation (and its tests) can load content data without pulling in any
 * drawing code.
 */
export const ART_PACKS: readonly ArtPack[] = [stoneAgeArt];

export function loadArt(): ArtLibrary {
  return new ArtLibrary(ART_PACKS);
}
