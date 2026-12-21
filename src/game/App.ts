import type { AiDifficulty } from '@/ai/profiles';
import { loadContent } from '@/content';
import { loadArt } from '@/content/art';
import { GameLoop } from '@/core/GameLoop';
import { lerp } from '@/core/math';
import { CameraInput } from '@/input/CameraInput';
import {
  canInstall,
  isIos,
  isStandalone,
  onInstallAvailabilityChange,
  promptInstall,
} from '@/pwa/pwa';
import { Renderer } from '@/render/Renderer';
import { trainUnit, useAbility } from '@/sim/commands';
import { currentEra, livingUnits } from '@/sim/queries';
import type { Team } from '@/sim/types';
import type { World } from '@/sim/world';
import { el } from '@/ui/dom';
import { Hud } from '@/ui/hud/Hud';
import { createGameOverScreen, createMainMenu, createPauseMenu } from '@/ui/screens';
import { STRINGS } from '@/ui/strings';
import { GameSession } from './GameSession';
import { loadSettings, saveSettings } from './settings';

/** `menu` shows a computer-vs-computer demo battle behind the main menu. */
type AppState = 'menu' | 'playing' | 'paused' | 'over';

/** Game speeds the speed button cycles through. */
const SPEEDS = [1, 2] as const;

/** Media query for "a phone/tablet held upright", where the layout does not fit. */
const PORTRAIT_QUERY = '(orientation: portrait) and (pointer: coarse)';

/**
 * The application shell: owns the page, the game loop and the current match,
 * and moves between menu, playing, paused and game over.
 *
 * It is the only place where simulation, renderer, input and UI meet. Each of
 * those can be understood (and replaced) on its own; `App` just wires them
 * together.
 */
export class App {
  private readonly content = loadContent();
  private readonly art = loadArt();
  private readonly settings = loadSettings();

  private readonly canvas = el('canvas', { class: 'field__canvas' });
  private readonly field = el('div', { class: 'field' }, [this.canvas]);
  private readonly stage = el('div', { class: 'stage' }, [this.field]);
  private readonly overlayHost = el('div', { class: 'overlay-host' });

  private readonly renderer = new Renderer(this.canvas, this.art);
  private readonly cameraInput = new CameraInput(
    this.canvas,
    this.renderer.camera,
    () => this.renderer.worldUnitsPerPixel,
  );
  private readonly loop = new GameLoop({
    update: (dt) => this.update(dt),
    render: (frameSeconds) => this.render(frameSeconds),
  });

  private state!: AppState;
  private session!: GameSession;
  private hud: Hud | null = null;
  private speedIndex = 0;
  /** Stops the renderer's effects from listening to the previous match. */
  private detachEffects: (() => void) | null = null;
  /** Seconds since the match ended; delays the result screen / demo restart. */
  private sinceOutcome = 0;

  constructor(private readonly root: HTMLElement) {
    root.append(
      this.stage,
      this.overlayHost,
      el('div', { class: 'rotate-hint' }, [el('p', { text: STRINGS.rotate })]),
    );

    new ResizeObserver(() => this.renderer.resize(this.world.config.worldWidth)).observe(
      this.canvas,
    );
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
    window.matchMedia(PORTRAIT_QUERY).addEventListener('change', (event) => {
      if (event.matches) this.pause();
    });
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    onInstallAvailabilityChange(() => {
      if (this.state === 'menu') this.showOverlay(this.buildMainMenu());
    });

    this.showMenu();

    // Debugging aid: in development the running app is reachable from the
    // browser console as `__app` (e.g. `__app.session.world.sides.player.gold = 9999`).
    if (import.meta.env.DEV) (window as unknown as { __app: App }).__app = this;
  }

  start(): void {
    this.loop.start();
  }

  private get world(): World {
    return this.session.world;
  }

  // --- State transitions -----------------------------------------------------

  private showMenu(): void {
    this.beginSession(true);
    this.setState('menu');
    this.showOverlay(this.buildMainMenu());
  }

  private startGame(): void {
    this.beginSession(false);
    this.setState('playing');
    this.showOverlay(null);
    // Started while the phone is upright: wait, paused, behind the rotate hint.
    if (window.matchMedia(PORTRAIT_QUERY).matches) this.pause();
  }

  private pause(): void {
    if (this.state !== 'playing') return;
    this.setState('paused');
    this.showOverlay(
      createPauseMenu({
        onResume: () => this.resume(),
        onRestart: () => this.startGame(),
        onQuit: () => this.showMenu(),
      }),
    );
  }

  private resume(): void {
    if (this.state !== 'paused') return;
    this.setState('playing');
    this.showOverlay(null);
  }

  private showResult(): void {
    this.setState('over');
    this.showOverlay(
      createGameOverScreen({
        victory: this.world.outcome?.winner === 'player',
        seconds: this.world.time,
        player: this.world.sides.player,
        onAgain: () => this.startGame(),
        onQuit: () => this.showMenu(),
      }),
    );
  }

  private setState(state: AppState): void {
    this.state = state;
    // Exposed to CSS (e.g. the rotate hint is only shown outside the menu).
    this.root.dataset.state = state;
  }

  /** Replaces the current match (and its HUD) with a fresh one. */
  private beginSession(demo: boolean): void {
    this.detachEffects?.();
    this.hud?.destroy();
    this.hud = null;

    this.session = new GameSession({
      content: this.content,
      difficulty: this.settings.difficulty,
      demo,
    });
    this.sinceOutcome = 0;
    this.speedIndex = 0;
    this.loop.timeScale = SPEEDS[0];

    this.renderer.effects.clear();
    this.detachEffects = this.renderer.effects.attach(this.world);

    if (!demo) {
      this.hud = new Hud(this.world, this.art, {
        onPause: () => this.pause(),
        onCycleSpeed: () => this.cycleSpeed(),
        onJumpToBase: (team) => this.jumpToBase(team),
      });
      this.field.append(this.hud.top);
      this.stage.append(this.hud.bottom);
    }

    // The layout may have changed (control bar added/removed): refit the canvas.
    this.renderer.resize(this.world.config.worldWidth);
    if (demo) this.renderer.camera.centerOn(this.world.config.worldWidth / 2);
    else this.renderer.camera.x = 0;
    this.renderer.camera.clamp();
  }

  // --- Frame callbacks -------------------------------------------------------

  private update(dt: number): void {
    if (this.state === 'paused' || this.state === 'over') return;
    this.session.simulation.step(dt);

    if (!this.world.outcome) return;
    // Let the final blow sink in before reacting to the end of the match.
    this.sinceOutcome += dt;
    if (this.state === 'playing' && this.sinceOutcome > 1.2) this.showResult();
    else if (this.state === 'menu' && this.sinceOutcome > 4) {
      this.beginSession(true); // Endless demo battles behind the menu.
    }
  }

  private render(frameSeconds: number): void {
    if (this.state === 'menu') this.followBattle(frameSeconds);
    else this.cameraInput.update(frameSeconds);

    this.renderer.render(this.world, frameSeconds);
    this.hud?.update();
  }

  /** Demo camera: drift towards the middle of the front line. */
  private followBattle(frameSeconds: number): void {
    const frontOf = (team: Team, fallback: number): number => {
      const xs = livingUnits(this.world, team).map((unit) => unit.x);
      if (xs.length === 0) return fallback;
      return team === 'player' ? Math.max(...xs) : Math.min(...xs);
    };
    const { player, enemy } = this.world.sides;
    const focus = (frontOf('player', player.base.frontX) + frontOf('enemy', enemy.base.frontX)) / 2;
    const camera = this.renderer.camera;
    const target = focus - camera.viewWidth / 2;
    camera.x = lerp(camera.x, target, Math.min(1, frameSeconds * 0.8));
    camera.clamp();
  }

  // --- Player actions --------------------------------------------------------

  private cycleSpeed(): number {
    this.speedIndex = (this.speedIndex + 1) % SPEEDS.length;
    const speed = SPEEDS[this.speedIndex] ?? 1;
    this.loop.timeScale = speed;
    return speed;
  }

  private jumpToBase(team: Team): void {
    this.renderer.camera.centerOn(this.world.sides[team].base.x);
  }

  /** Keyboard shortcuts: 1–9 train units, Space uses the ability, P/Esc pauses. */
  private onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
      return;
    }
    if (this.state !== 'playing' || event.repeat) return;

    if (event.key === ' ') {
      event.preventDefault();
      useAbility(this.world, 'player');
      return;
    }
    const index = Number(event.key) - 1;
    const unitId = currentEra(this.world, this.world.sides.player).units[index];
    if (unitId) trainUnit(this.world, 'player', unitId);
  }

  // --- Overlays --------------------------------------------------------------

  private showOverlay(overlay: HTMLElement | null): void {
    this.overlayHost.replaceChildren(...(overlay ? [overlay] : []));
  }

  private buildMainMenu(): HTMLElement {
    let installHint: string | undefined;
    if (isStandalone()) installHint = STRINGS.menu.installed;
    else if (isIos()) installHint = STRINGS.menu.installHintIos;

    return createMainMenu({
      difficulty: this.settings.difficulty,
      onDifficultyChange: (difficulty: AiDifficulty) => {
        this.settings.difficulty = difficulty;
        saveSettings(this.settings);
      },
      onPlay: () => this.startGame(),
      onInstall: canInstall() ? () => void promptInstall() : undefined,
      installHint,
    });
  }
}
