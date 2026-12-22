import type { AbilityDef } from '@/content/types';
import type { StampedeParams } from '@/sim/abilities/stampede';

/**
 * Stone Age special: a herd of aurochs that tramples everything on its way.
 *
 * It hits every enemy unit on the field, so the damage is deliberately modest:
 * enough to finish off the wounded and soften a wave, not to erase one.
 */
export const aurochsStampede: AbilityDef<StampedeParams> = {
  id: 'aurochs-stampede',
  name: 'Urokseflokk',
  description: 'En flokk urokser stormer over slagmarken og skader alle fiender.',
  cooldown: 60,
  effect: 'stampede',
  params: { damage: 40, speed: 300, length: 200 },
};

export const stoneAgeAbilities = [aurochsStampede] as const;
