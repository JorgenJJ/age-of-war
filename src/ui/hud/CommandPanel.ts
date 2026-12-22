import { clamp } from '@/core/math';
import { evolve } from '@/sim/commands';
import { currentEra, nextEra } from '@/sim/queries';
import { el, setClass, setText } from '../dom';
import { STRINGS } from '../strings';
import { ICON_XP } from '../svg';
import type { HudContext, HudPart } from './types';

/** The evolve button: experience gathered towards the next era, and the step itself. */
export function createCommandPanel(context: HudContext): HudPart {
  const evolveFill = el('span', { class: 'evolve__fill' });
  const evolveLabel = el('span', { class: 'evolve__label' });
  const evolveDetail = el('span', { class: 'evolve__detail' });
  const evolveButton = el(
    'button',
    {
      class: 'evolve',
      attrs: { type: 'button' },
      onClick: () => context.issue(() => evolve(context.world, 'player')),
    },
    [
      el('span', { class: 'evolve__icon', html: ICON_XP }),
      el('span', { class: 'evolve__text' }, [evolveLabel, evolveDetail]),
      el('span', { class: 'evolve__bar' }, [evolveFill]),
    ],
  );

  const element = el('div', { class: 'panel panel--command' }, [evolveButton]);

  let lastSignature = '';

  return {
    element,
    update(world) {
      const side = world.sides.player;
      const era = currentEra(world, side);
      const next = nextEra(world, side);
      const xp = Math.floor(side.xp);
      const signature = `${era.id}|${xp}`;
      if (signature === lastSignature) return;
      lastSignature = signature;

      if (next) {
        const fraction = clamp(side.xp / era.evolveXp, 0, 1);
        evolveFill.style.transform = `scaleX(${fraction})`;
        setText(evolveLabel, STRINGS.hud.nextEra);
        setText(evolveDetail, fraction >= 1 ? next.name : `${xp} / ${era.evolveXp}`);
        setClass(evolveButton, 'is-disabled', fraction < 1);
        setClass(evolveButton, 'is-ready', fraction >= 1);
      } else {
        evolveFill.style.transform = 'scaleX(0)';
        setText(evolveLabel, STRINGS.hud.finalEra);
        setText(evolveDetail, STRINGS.hud.comingSoon);
        setClass(evolveButton, 'is-disabled', true);
        setClass(evolveButton, 'is-ready', false);
      }
    },
  };
}
