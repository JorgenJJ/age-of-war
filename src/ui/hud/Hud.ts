import type { ArtLibrary } from '@/render/art';
import type { Camera } from '@/render/Camera';
import type { CommandResult } from '@/sim/commands';
import type { World } from '@/sim/world';
import { el, setClass } from '../dom';
import { FAILURE_MESSAGES, STRINGS } from '../strings';
import { createCampPanel } from './CampPanel';
import type { CampPanel } from './CampPanel';
import { createCommandPanel } from './CommandPanel';
import { createDefencePanel } from './DefencePanel';
import { createMinimap } from './Minimap';
import type { TopBarActions } from './TopBar';
import { createTopBar } from './TopBar';
import type { HudContext, HudPart } from './types';
import { createWaveIndicator } from './WaveIndicator';

type Tab = 'camp' | 'defence';

export interface HudActions extends TopBarActions {
  /** The player pointed at a spot on the minimap. */
  onPanTo(worldX: number): void;
  /** The player selected a plot in the camp (or none). */
  onSelectPlot(plot: number | null): void;
}

/**
 * The in-game interface. The battlefield is the upper part of the screen and
 * everything the player does happens below it:
 *
 * - `top` lies over the battlefield: gold, base health, camera/speed/pause.
 * - `bottom` is the build area: a minimap strip, the wave countdown, and the
 *   camp (or, on the other tab, the base defences) next to the ability and
 *   evolve buttons.
 *
 * The same DOM serves both orientations; CSS rearranges it (see main.css).
 * The HUD is plain DOM around the canvas, which keeps it accessible, easy to
 * restyle and independent of the renderer.
 *
 * A HUD belongs to one match; create a new one for each new game.
 */
export class Hud {
  /** Overlay shown on top of the battlefield. */
  readonly top: HTMLElement;
  /** Build area shown below the battlefield. */
  readonly bottom: HTMLElement;

  private readonly parts: HudPart[];
  private readonly camp: CampPanel;
  private readonly toast = el('div', { class: 'toast', attrs: { role: 'status' } });
  private toastTimer = 0;

  constructor(
    private readonly world: World,
    art: ArtLibrary,
    camera: Camera,
    actions: HudActions,
  ) {
    const context: HudContext = {
      world,
      art,
      issue: (command) => this.report(command()),
    };

    const topBar = createTopBar(context, actions);
    const minimap = createMinimap(world, camera, actions.onPanTo);
    const wave = createWaveIndicator(context);
    const camp = createCampPanel(context, actions.onSelectPlot);
    const defence = createDefencePanel(context);
    const command = createCommandPanel(context);
    this.camp = camp;
    this.parts = [topBar, minimap, wave, camp, defence, command];

    // Tabs switch the main part of the build area between camp and defences.
    const tabButtons = {} as Record<Tab, HTMLButtonElement>;
    const selectTab = (tab: Tab): void => {
      setClass(camp.element, 'is-hidden', tab !== 'camp');
      setClass(defence.element, 'is-hidden', tab !== 'defence');
      setClass(tabButtons.camp, 'is-active', tab === 'camp');
      setClass(tabButtons.defence, 'is-active', tab === 'defence');
    };
    for (const tab of ['camp', 'defence'] as const) {
      tabButtons[tab] = el('button', {
        class: 'tab',
        text: STRINGS.hud[tab],
        attrs: { type: 'button' },
        onClick: () => selectTab(tab),
      });
    }
    selectTab('camp');

    this.top = el('div', { class: 'hud-top-layer' }, [topBar.element, this.toast]);
    this.bottom = el('div', { class: 'hud-bottom' }, [
      minimap.element,
      el('div', { class: 'build' }, [
        el('div', { class: 'build__header' }, [
          el('div', { class: 'tabs' }, [tabButtons.camp, tabButtons.defence]),
          wave.element,
        ]),
        el('div', { class: 'build__body' }, [camp.element, defence.element]),
        command.element,
      ]),
    ]);
  }

  /** Refreshes every part. Called once per frame. */
  update(): void {
    for (const part of this.parts) part.update(this.world);
  }

  /** Keyboard shortcut: construct the n-th building on the selected plot. */
  buildByIndex(index: number): void {
    this.camp.buildByIndex(index);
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
