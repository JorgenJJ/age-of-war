import { clamp } from '@/core/math';
import { abilityIcon } from '@/render/icons';
import { evolve, useAbility } from '@/sim/commands';
import { currentEra, nextEra } from '@/sim/queries';
import type { World } from '@/sim/world';
import { el, setClass, setText } from '../dom';
import { STRINGS } from '../strings';
import { ICON_XP } from '../svg';
import type { HudContext, HudPart } from './types';

/** The special ability button (with cooldown) and the evolve button (with XP progress). */
export function createCommandPanel(context: HudContext): HudPart {
  const { art } = context;

  const abilityIconHolder = el('span', { class: 'ability__icon' });
  const abilityCooldown = el('span', { class: 'ability__cooldown' });
  const abilityTimer = el('span', { class: 'ability__timer' });
  const ability = el(
    'button',
    {
      class: 'ability',
      attrs: { type: 'button' },
      onClick: () => context.issue(() => useAbility(context.world, 'player')),
    },
    [abilityIconHolder, abilityCooldown, abilityTimer],
  );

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

  const element = el('div', { class: 'panel panel--command' }, [ability, evolveButton]);

  let builtForEra = '';
  let lastCooldown = -1;
  let lastXp = -1;

  const rebuild = (world: World): void => {
    const era = currentEra(world, world.sides.player);
    builtForEra = era.id;
    const def = world.content.abilities.get(era.ability);
    abilityIconHolder.replaceChildren(abilityIcon(art, def, 44));
    ability.title = `${def.name} – ${def.description}`;
    ability.setAttribute('aria-label', def.name);
    lastXp = -1;
  };

  return {
    element,
    update(world) {
      const side = world.sides.player;
      if (side.eraId !== builtForEra) rebuild(world);

      // Ability cooldown: a shade that drains away plus the seconds left.
      const era = currentEra(world, side);
      const def = world.content.abilities.get(era.ability);
      const seconds = Math.ceil(side.abilityCooldown);
      if (seconds !== lastCooldown) {
        lastCooldown = seconds;
        setText(abilityTimer, seconds > 0 ? String(seconds) : '');
        setClass(ability, 'is-disabled', seconds > 0);
      }
      abilityCooldown.style.transform = `scaleY(${clamp(side.abilityCooldown / def.cooldown, 0, 1).toFixed(3)})`;

      // Evolve: XP progress towards the next era, if there is one.
      const next = nextEra(world, side);
      const xp = Math.floor(side.xp);
      if (xp !== lastXp) {
        lastXp = xp;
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
      }
    },
  };
}
