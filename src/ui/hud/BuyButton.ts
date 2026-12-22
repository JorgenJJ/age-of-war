import { el } from '../dom';
import { ICON_GOLD } from '../svg';

/** A price tag: coin and amount. */
export function createCost(amount: string): HTMLElement {
  return el('span', { class: 'buybtn__cost' }, [
    el('span', { class: 'buybtn__coin', html: ICON_GOLD }),
    amount,
  ]);
}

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
        'aria-label': `${options.name}, ${options.cost}`,
      },
      onClick: options.onClick,
    },
    [
      options.icon,
      el('span', { class: 'buybtn__name', text: options.name }),
      createCost(String(options.cost)),
    ],
  );
}
