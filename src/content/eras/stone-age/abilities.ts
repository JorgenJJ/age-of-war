import type { AbilityDef } from '@/content/types';
import type { StampedeParams } from '@/sim/abilities/stampede';

/** Stone Age special: a herd of aurochs that tramples everything on its way. */
export const aurochsStampede: AbilityDef<StampedeParams> = {
  id: 'aurochs-stampede',
  name: 'Urokseflokk',
  description: 'En flokk urokser stormer over slagmarken og tramper ned alle fiender.',
  cooldown: 60,
  effect: 'stampede',
  params: { damage: 90, speed: 300, length: 200 },
};

export const stoneAgeAbilities = [aurochsStampede] as const;
