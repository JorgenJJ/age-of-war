import type { TurretDef } from '@/content/types';
import { turretIcon } from '@/render/icons';
import { buyTurret, buyTurretSlot, sellTurret } from '@/sim/commands';
import { currentEra, nextTurretSlotCost, turretRefund } from '@/sim/queries';
import type { World } from '@/sim/world';
import { el, setClass } from '../dom';
import { STRINGS } from '../strings';
import { ICON_GOLD, ICON_PLUS } from '../svg';
import type { HudContext, HudPart } from './types';
import { createBuyButton } from './BuyButton';

/** Milliseconds a "tap again to sell" confirmation stays armed. */
const SELL_CONFIRM_MS = 2500;

/**
 * Base defences: buy turrets (they go into the first free slot), see what is
 * mounted in each slot, sell a turret (tap its slot twice) and unlock more
 * slots.
 */
export function createDefencePanel(context: HudContext): HudPart {
  const { art } = context;
  const buttons = el('div', { class: 'panel__buttons' });
  const slots = el('div', { class: 'slots' });
  const element = el('div', { class: 'panel panel--defence' }, [buttons, slots]);

  let builtForEra = '';
  let entries: { def: TurretDef; button: HTMLButtonElement }[] = [];
  /** Signature of the slot row currently in the DOM, to avoid needless rebuilds. */
  let slotSignature = '';
  let armedSlot = -1;
  let armedUntil = 0;

  const rebuildButtons = (world: World): void => {
    const era = currentEra(world, world.sides.player);
    builtForEra = era.id;
    entries = era.turrets.map((id) => {
      const def = world.content.turrets.get(id);
      const button = createBuyButton({
        icon: turretIcon(art, def, 40),
        name: def.name,
        description: def.description,
        cost: def.cost,
        onClick: () => context.issue(() => buyTurret(context.world, 'player', def.id)),
      });
      return { def, button };
    });
    buttons.replaceChildren(...entries.map((entry) => entry.button));
  };

  const onSlotClick = (index: number): void => {
    const turret = context.world.sides.player.base.turrets[index];
    if (!turret) return;
    if (armedSlot === index && performance.now() < armedUntil) {
      armedSlot = -1;
      context.issue(() => sellTurret(context.world, 'player', index));
    } else {
      armedSlot = index;
      armedUntil = performance.now() + SELL_CONFIRM_MS;
    }
  };

  const rebuildSlots = (world: World): void => {
    const side = world.sides.player;
    const chips: HTMLElement[] = side.base.turrets.map((turret, index) => {
      if (!turret) {
        return el('div', { class: 'slot slot--empty' }, [
          el('span', { class: 'slot__label', text: STRINGS.hud.emptySlot }),
        ]);
      }
      const armed = armedSlot === index;
      return el(
        'button',
        {
          class: `slot slot--filled${armed ? ' is-armed' : ''}`,
          attrs: { type: 'button', title: `${turret.def.name} – ${STRINGS.hud.sell}` },
          onClick: () => onSlotClick(index),
        },
        armed
          ? [
              el('span', { class: 'slot__label', text: STRINGS.hud.sell }),
              el('span', { class: 'slot__cost', text: `+${turretRefund(world, turret.def.cost)}` }),
            ]
          : [turretIcon(art, turret.def, 30)],
      );
    });

    const slotCost = nextTurretSlotCost(world, side);
    if (slotCost !== undefined) {
      chips.push(
        el(
          'button',
          {
            class: 'slot slot--buy',
            attrs: { type: 'button', title: STRINGS.hud.buySlot, 'data-cost': String(slotCost) },
            onClick: () => context.issue(() => buyTurretSlot(context.world, 'player')),
          },
          [
            el('span', { class: 'slot__plus', html: ICON_PLUS }),
            el('span', { class: 'slot__cost' }, [
              el('span', { class: 'buybtn__coin', html: ICON_GOLD }),
              String(slotCost),
            ]),
          ],
        ),
      );
    }
    slots.replaceChildren(...chips);
  };

  return {
    element,
    update(world) {
      const side = world.sides.player;
      if (side.eraId !== builtForEra) rebuildButtons(world);

      if (armedSlot >= 0 && performance.now() >= armedUntil) armedSlot = -1;
      const signature =
        side.base.turrets.map((turret) => turret?.def.id ?? '-').join('|') + `#${armedSlot}`;
      if (signature !== slotSignature) {
        slotSignature = signature;
        rebuildSlots(world);
      }

      const noFreeSlot = !side.base.turrets.includes(null);
      for (const { def, button } of entries) {
        setClass(button, 'is-disabled', noFreeSlot || side.gold < def.cost);
      }
      const buySlot = slots.querySelector<HTMLElement>('.slot--buy');
      if (buySlot) setClass(buySlot, 'is-disabled', side.gold < Number(buySlot.dataset.cost));
    },
  };
}
