import type { UnitDef } from '@/content/types';
import { unitIcon } from '@/render/icons';
import { trainUnit } from '@/sim/commands';
import { currentEra } from '@/sim/queries';
import type { World } from '@/sim/world';
import { el, setClass } from '../dom';
import { STRINGS } from '../strings';
import { ICON_GOLD } from '../svg';
import type { HudContext, HudPart } from './types';

/** Shared look of every purchase button: picture, name and price. */
export function createBuyButton(options: {
  icon: HTMLElement;
  name: string;
  description: string;
  cost: number;
  onClick(): void;
}): HTMLButtonElement {
  return el(
    'button',
    {
      class: 'buybtn',
      attrs: {
        type: 'button',
        title: `${options.name} – ${options.description}`,
        'aria-label': options.name,
      },
      onClick: options.onClick,
    },
    [
      options.icon,
      el('span', { class: 'buybtn__name', text: options.name }),
      el('span', { class: 'buybtn__cost' }, [
        el('span', { class: 'buybtn__coin', html: ICON_GOLD }),
        String(options.cost),
      ]),
    ],
  );
}

/**
 * Buttons for training the current era's units, plus the training queue.
 * The buttons are rebuilt automatically when the player changes era.
 */
export function createUnitPanel(context: HudContext): HudPart {
  const { world, art } = context;
  const buttons = el('div', { class: 'panel__buttons' });
  const pips = Array.from({ length: world.config.maxQueueLength }, () =>
    el('span', { class: 'queue__pip' }),
  );
  const progress = el('span', { class: 'queue__progress' });
  const queue = el('div', { class: 'queue', attrs: { 'aria-label': STRINGS.hud.queue } }, [
    el('span', { class: 'queue__label', text: STRINGS.hud.queue }),
    el('div', { class: 'queue__pips' }, pips),
    el('div', { class: 'queue__bar' }, [progress]),
  ]);
  const element = el('div', { class: 'panel panel--units' }, [buttons, queue]);

  let builtForEra = '';
  let entries: { def: UnitDef; button: HTMLButtonElement }[] = [];

  const rebuild = (world: World): void => {
    const era = currentEra(world, world.sides.player);
    builtForEra = era.id;
    entries = era.units.map((id) => {
      const def = world.content.units.get(id);
      const button = createBuyButton({
        icon: unitIcon(art, def, 40),
        name: def.name,
        description: def.description,
        cost: def.cost,
        onClick: () => context.issue(() => trainUnit(context.world, 'player', def.id)),
      });
      return { def, button };
    });
    buttons.replaceChildren(...entries.map((entry) => entry.button));
  };

  let lastProgress = -1;

  return {
    element,
    update(world) {
      const side = world.sides.player;
      if (side.eraId !== builtForEra) rebuild(world);

      const queueFull = side.queue.length >= world.config.maxQueueLength;
      for (const { def, button } of entries) {
        setClass(button, 'is-disabled', queueFull || side.gold < def.cost);
      }

      pips.forEach((pip, index) => setClass(pip, 'is-filled', index < side.queue.length));
      const order = side.queue[0];
      const fraction = order ? 1 - order.remaining / order.def.trainTime : 0;
      const rounded = Math.round(fraction * 50) / 50;
      if (rounded !== lastProgress) {
        lastProgress = rounded;
        progress.style.transform = `scaleX(${rounded})`;
      }
    },
  };
}
