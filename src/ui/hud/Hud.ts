import type { ArtLibrary } from '@/render/art';
import type { CommandResult } from '@/sim/commands';
import type { World } from '@/sim/world';
import { el, setClass } from '../dom';
import { FAILURE_MESSAGES, STRINGS } from '../strings';
import { createCommandPanel } from './CommandPanel';
import { createDefencePanel } from './DefencePanel';
import type { TopBarActions } from './TopBar';
import { createTopBar } from './TopBar';
import type { HudContext, HudPart } from './types';
import { createUnitPanel } from './UnitPanel';

type Tab = 'units' | 'defence';

/**
 * The in-game interface: a top bar over the battlefield and a control bar
 * below it. The HUD is plain DOM layered around the canvas, which makes it
 * accessible, easy to restyle with CSS and independent of the renderer.
 *
 * A HUD belongs to one match; create a new one for each new game.
 */
export class Hud {
  /** Overlay shown on top of the battlefield. */
  readonly top: HTMLElement;
  /** Control bar shown below the battlefield. */
  readonly bottom: HTMLElement;

  private readonly parts: HudPart[];
  private readonly toast = el('div', { class: 'toast', attrs: { role: 'status' } });
  private toastTimer = 0;

  constructor(
    private readonly world: World,
    art: ArtLibrary,
    actions: TopBarActions,
  ) {
    const context: HudContext = {
      world,
      art,
      issue: (command) => this.report(command()),
    };

    const topBar = createTopBar(context, actions);
    const units = createUnitPanel(context);
    const defence = createDefencePanel(context);
    const command = createCommandPanel(context);
    this.parts = [topBar, units, defence, command];

    // Tabs switch the left part of the control bar between units and defences.
    const tabButtons = {} as Record<Tab, HTMLButtonElement>;
    const selectTab = (tab: Tab): void => {
      setClass(units.element, 'is-hidden', tab !== 'units');
      setClass(defence.element, 'is-hidden', tab !== 'defence');
      setClass(tabButtons.units, 'is-active', tab === 'units');
      setClass(tabButtons.defence, 'is-active', tab === 'defence');
    };
    for (const tab of ['units', 'defence'] as const) {
      tabButtons[tab] = el('button', {
        class: 'tab',
        text: STRINGS.hud[tab],
        attrs: { type: 'button' },
        onClick: () => selectTab(tab),
      });
    }
    selectTab('units');

    this.top = el('div', { class: 'hud-top-layer' }, [topBar.element, this.toast]);
    this.bottom = el('div', { class: 'hud-bottom' }, [
      el('div', { class: 'tabs' }, [tabButtons.units, tabButtons.defence]),
      units.element,
      defence.element,
      el('div', { class: 'hud-bottom__spacer' }),
      command.element,
    ]);
  }

  /** Refreshes every part. Called once per frame. */
  update(): void {
    for (const part of this.parts) part.update(this.world);
  }

  /** Shows a short message explaining why a command was refused. */
  private report(result: CommandResult): void {
    if (result.ok) return;
    const message = FAILURE_MESSAGES[result.reason];
    if (!message) return;
    this.toast.textContent = message;
    this.toast.classList.add('is-visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('is-visible'), 1400);
  }

  destroy(): void {
    window.clearTimeout(this.toastTimer);
    this.top.remove();
    this.bottom.remove();
  }
}
