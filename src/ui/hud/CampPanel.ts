import type { BuildingDef } from '@/content/types';
import { unitIcon } from '@/render/icons';
import { buildBuilding, equipBuilding, sellBuilding, upgradeBuilding } from '@/sim/commands';
import {
  buildingRefund,
  currentEra,
  plotColumn,
  plotRow,
  producedUnit,
  upgradeCost,
} from '@/sim/queries';
import type { Building, World } from '@/sim/world';
import { el, setClass, setText } from '../dom';
import { STRINGS } from '../strings';
import { createBuyButton, createCost } from './BuyButton';
import type { HudContext, HudPart } from './types';

/** Milliseconds a "tap again to demolish" confirmation stays armed. */
const SELL_CONFIRM_MS = 2500;

export interface CampPanel extends HudPart {
  /** Builds the n-th building of the current era on the selected plot (keyboard shortcut). */
  buildByIndex(index: number): void;
}

/**
 * The heart of the game's interface: the player's camp as a grid of plots.
 *
 * The grid mirrors the camp on the battlefield — its right-hand column is the
 * one closest to the base, whose units lead each wave. Tapping a plot selects
 * it; the row of buttons next to the grid then offers what can be done there:
 * construct a building on an empty plot, or equip, upgrade or demolish the one
 * standing on it. After building, the selection moves on to the next empty plot, so a
 * camp can be laid out with few taps.
 *
 * @param onSelect - told which plot is selected, so the battlefield can mark it.
 */
export function createCampPanel(
  context: HudContext,
  onSelect: (plot: number | null) => void,
): CampPanel {
  const { art } = context;
  const { rows, columns } = context.world.config.camp;

  // Start on the front plot of the middle row.
  let selected = Math.floor((rows - 1) / 2) * columns;

  // --- Grid ---
  const cells: HTMLButtonElement[] = [];
  const cellSignatures: string[] = [];
  const grid = el('div', { class: 'camp__grid', attrs: { role: 'group' } });
  grid.style.setProperty('--camp-columns', String(columns));
  for (let plot = 0; plot < rows * columns; plot++) {
    cells[plot] = el('button', {
      class: 'plot',
      attrs: { type: 'button' },
      onClick: () => select(plot),
    });
    cellSignatures[plot] = '?';
  }
  // Visual order: row by row, with column 0 (the front) on the right.
  for (let row = 0; row < rows; row++) {
    for (let column = columns - 1; column >= 0; column--) {
      const cell = cells[row * columns + column];
      if (cell) grid.append(cell);
    }
  }

  // --- Actions for the selected plot ---
  const actions = el('div', { class: 'camp__actions' });
  let actionsSignature = '';
  /** Refreshes enabled/disabled states of the current action buttons. */
  let refreshActions: (world: World) => void = () => {};
  let sellArmedUntil = 0;

  const element = el('div', { class: 'camp' }, [
    el('div', { class: 'camp__field' }, [
      el('div', { class: 'camp__caption' }, [
        el('span', { text: STRINGS.hud.rear }),
        el('span', { text: STRINGS.hud.front }),
      ]),
      grid,
    ]),
    actions,
  ]);

  function select(plot: number): void {
    selected = plot;
    sellArmedUntil = 0;
    onSelect(plot);
  }
  onSelect(selected);

  /** The next empty plot after a build: further down the same column first. */
  function nextEmptyPlot(world: World, from: number): number | null {
    const buildings = world.sides.player.buildings;
    const column = plotColumn(world, from);
    for (let step = 1; step < rows; step++) {
      const plot = ((plotRow(world, from) + step) % rows) * columns + column;
      if (!buildings[plot]) return plot;
    }
    const any = buildings.indexOf(null);
    return any < 0 ? null : any;
  }

  function build(def: BuildingDef): void {
    const plot = selected;
    context.issue(() => {
      const result = buildBuilding(context.world, 'player', def.id, plot);
      if (result.ok) {
        const next = nextEmptyPlot(context.world, plot);
        if (next !== null) select(next);
      }
      return result;
    });
  }

  /** Everything about a building that changes how it is shown. */
  const signatureOf = (building: Building | null | undefined): string =>
    building ? `${building.def.id}:${building.level}:${building.equipped ? 'e' : ''}` : '';

  function updateCell(world: World, plot: number): void {
    const cell = cells[plot];
    if (!cell) return;
    const building = world.sides.player.buildings[plot];
    const signature = signatureOf(building);
    if (signature !== cellSignatures[plot]) {
      cellSignatures[plot] = signature;
      if (building) {
        // The picture is the unit the building sends out — equipment and all.
        cell.replaceChildren(
          unitIcon(art, producedUnit(world, building), 34),
          ...(building.equipped ? [el('span', { class: 'plot__gear', text: '★' })] : []),
          ...(building.level > 1
            ? [el('span', { class: 'plot__level', text: String(building.level) })]
            : []),
        );
        const equipment = building.equipped ? `, ${building.def.equipment?.name ?? ''}` : '';
        cell.setAttribute(
          'aria-label',
          `${building.def.name}, ${STRINGS.hud.level} ${building.level}${equipment}`,
        );
      } else {
        cell.replaceChildren(el('span', { class: 'plot__plus', text: '+' }));
        cell.setAttribute('aria-label', STRINGS.hud.emptyPlot);
      }
      setClass(cell, 'plot--filled', building !== null && building !== undefined);
    }
    setClass(cell, 'is-selected', plot === selected);
  }

  /** Buttons for an empty plot: one per building of the current era. */
  function showBuildActions(world: World): void {
    const era = currentEra(world, world.sides.player);
    const entries = era.buildings.map((id) => {
      const def = world.content.buildings.get(id);
      const button = createBuyButton({
        icon: unitIcon(art, world.content.units.get(def.unit), 40),
        name: def.name,
        description: def.description,
        cost: def.cost,
        onClick: () => build(def),
      });
      return { def, button };
    });
    actions.replaceChildren(...entries.map((entry) => entry.button));
    refreshActions = (current) => {
      for (const { def, button } of entries) {
        setClass(button, 'is-disabled', current.sides.player.gold < def.cost);
      }
    };
  }

  /** Buttons for a built plot: what stands there, its equipment, upgrade and demolish. */
  function showBuildingActions(world: World, plot: number): void {
    const building = world.sides.player.buildings[plot];
    if (!building) return;
    const unit = producedUnit(world, building);
    const cost = upgradeCost(world, building);

    // Equipment: a one-off purchase; once owned the button just says so.
    const equipment = building.def.equipment;
    const owned = building.equipped;
    const equip = equipment
      ? el(
          'button',
          {
            class: `actionbtn actionbtn--equip${owned ? ' is-owned' : ''}`,
            attrs: { type: 'button', title: `${equipment.name} – ${equipment.description}` },
            onClick: () => context.issue(() => equipBuilding(context.world, 'player', plot)),
          },
          [
            el('span', { class: 'actionbtn__label', text: equipment.name }),
            el('span', { class: 'actionbtn__detail', text: equipment.effect }),
            owned
              ? el('span', { class: 'actionbtn__detail', text: `✓ ${STRINGS.hud.equipped}` })
              : createCost(String(equipment.cost)),
          ],
        )
      : null;

    const upgrade = el(
      'button',
      {
        class: 'actionbtn actionbtn--upgrade',
        attrs: { type: 'button' },
        onClick: () => context.issue(() => upgradeBuilding(context.world, 'player', plot)),
      },
      [
        el('span', { class: 'actionbtn__label', text: STRINGS.hud.upgrade }),
        ...(cost === undefined
          ? [el('span', { class: 'actionbtn__detail', text: STRINGS.hud.maxLevel })]
          : [
              el('span', {
                class: 'actionbtn__detail',
                text: `${STRINGS.hud.level} ${building.level + 1}`,
              }),
              createCost(String(cost)),
            ]),
      ],
    );

    const sellLabel = el('span', { class: 'actionbtn__label', text: STRINGS.hud.demolish });
    const sell = el(
      'button',
      {
        class: 'actionbtn actionbtn--sell',
        attrs: { type: 'button' },
        onClick: () => {
          if (performance.now() < sellArmedUntil) {
            sellArmedUntil = 0;
            context.issue(() => sellBuilding(context.world, 'player', plot));
          } else {
            sellArmedUntil = performance.now() + SELL_CONFIRM_MS;
          }
        },
      },
      [sellLabel, createCost(`+${buildingRefund(world, building)}`)],
    );

    actions.replaceChildren(
      el('div', { class: 'camp__info', attrs: { title: unit.description } }, [
        unitIcon(art, unit, 34),
        el('span', { class: 'camp__info-name', text: unit.name }),
        el('span', {
          class: 'camp__info-detail',
          text: `${STRINGS.hud.level} ${building.level}`,
        }),
      ]),
      ...(equip ? [equip] : []),
      upgrade,
      sell,
    );
    refreshActions = (current) => {
      const gold = current.sides.player.gold;
      if (equip && equipment) setClass(equip, 'is-disabled', !owned && gold < equipment.cost);
      setClass(upgrade, 'is-disabled', cost === undefined || gold < cost);
      const armed = performance.now() < sellArmedUntil;
      setClass(sell, 'is-armed', armed);
      setText(sellLabel, armed ? STRINGS.hud.confirm : STRINGS.hud.demolish);
    };
  }

  return {
    element,
    buildByIndex(index) {
      const world = context.world;
      const id = currentEra(world, world.sides.player).buildings[index];
      if (id && !world.sides.player.buildings[selected]) build(world.content.buildings.get(id));
    },
    update(world) {
      const side = world.sides.player;
      for (let plot = 0; plot < cells.length; plot++) updateCell(world, plot);

      const building = side.buildings[selected];
      const signature = `${selected}|${side.eraId}|${signatureOf(building)}`;
      if (signature !== actionsSignature) {
        actionsSignature = signature;
        if (building) showBuildingActions(world, selected);
        else showBuildActions(world);
      }
      refreshActions(world);
    },
  };
}
