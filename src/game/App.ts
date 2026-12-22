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
import { livingUnits } from '@/sim/queries';
import type { Team } from '@/sim/types';
import type { World } from '@/sim/world';
import { el } from '@/ui/dom';
import { Hud } from '@/ui/hud/Hud';
import { OrientationController } from '@/ui/OrientationController';
import { createGameOverScreen, createMainMenu, createPauseMenu } from '@/ui/screens';
import { STRINGS } from '@/ui/strings';
import { GameSession } from './GameSession';
import { loadSettings, saveSettings } from './settings';

/** `menu` shows a computer-vs-computer demo battle behind the main menu. */
type AppState = 'menu' | 'playing' | 'paused' | 'over';

/** Game speeds the speed button cycles through. */
const SPEEDS = [1, 2] as const;

/** How quickly the camera catches up with the fighting (higher = snappier). */
const FOLLOW_SPEED = { demo: 0.8, playing: 2.2 } as const;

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
  private readonly orientation: OrientationController;

  private readonly canvas = el('canvas', { class: 'field__canvas' });
  private readonly field = el('div', { class: 'field' }, [this.canvas]);
  private readonly stage = el('div', { class: 'stage' }, [this.field]);
  private readonly overlayHost = el('div', { class: 'overlay-host' });

  private readonly renderer = new Renderer(this.canvas, this.art);
  private readonly cameraInput = new CameraInput(
    this.canvas,
    this.renderer.camera,
    () => this.renderer.worldUnitsPerPixel,
    // Looking around by hand takes over from the automatic camera.
    () => (this.followBattle = false),
  );
  private readonly loop = new GameLoop({
    update: (dt) => this.update(dt),
    render: (frameSeconds) => this.render(frameSeconds),
  });

  private state!: AppState;
  private session!: GameSession;
  private hud: Hud | null = null;
  private speedIndex = 0;
  /**
   * Whether the camera follows the fighting by itself. On by default — the
   * player's hands are busy building — and switched off by panning manually.
   */
  private followBattle = true;
  /** Stops the renderer's effects from listening to the previous match. */
  private detachEffects: (() => void) | null = null;
  /** Seconds since the match ended; delays the result screen / demo restart. */
  private sinceOutcome = 0;

  constructor(private readonly root: HTMLElement) {
    root.append(this.stage, this.overlayHost);
    this.orientation = new OrientationController(root);
    this.orientation.set(this.settings.orientation);

    new ResizeObserver(() => this.renderer.resize(this.world.config.worldWidth)).observe(
      this.canvas,
    );
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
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
        waves: this.world.wave.number,
        player: this.world.sides.player,
        onAgain: () => this.startGame(),
        onQuit: () => this.showMenu(),
      }),
    );
  }

  private setState(state: AppState): void {
    this.state = state;
    // Exposed to CSS, so styles can depend on what is going on.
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
      this.hud = new Hud(this.world, this.art, this.renderer.camera, {
        onPause: () => this.pause(),
        onCycleSpeed: () => this.cycleSpeed(),
        onJumpToBase: (team) => this.lookAt(this.world.sides[team].base.x),
        onToggleFollow: () => (this.followBattle = !this.followBattle),
        isFollowing: () => this.followBattle,
        onPanTo: (worldX) => this.lookAt(worldX),
        onSelectPlot: (plot) => (this.renderer.highlightedPlot = plot),
      });
      this.field.append(this.hud.top);
      this.stage.append(this.hud.bottom);
    }

    if (demo) this.renderer.highlightedPlot = null;
    this.followBattle = true;

    // The layout may have changed (build area added/removed): refit the canvas.
    this.renderer.resize(this.world.config.worldWidth);
    this.renderer.camera.centerOn(demo ? this.world.config.worldWidth / 2 : this.battleFocus());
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
    if (this.state === 'menu') this.followFocus(frameSeconds, FOLLOW_SPEED.demo);
    else {
      this.cameraInput.update(frameSeconds);
      if (this.followBattle && this.state === 'playing') {
        this.followFocus(frameSeconds, FOLLOW_SPEED.playing);
      }
    }

    this.renderer.render(this.world, frameSeconds);
    this.hud?.update();
  }

  /**
   * The point the automatic camera wants in the middle of the screen: the
   * middle of the front line while both sides have units out, otherwise the
   * foremost unit, and before anyone has marched the player's own camp.
   */
  private battleFocus(): number {
    const front = (team: Team): number | undefined => {
      const xs = livingUnits(this.world, team).map((unit) => unit.x);
      if (xs.length === 0) return undefined;
      return team === 'player' ? Math.max(...xs) : Math.min(...xs);
    };
    const player = front('player');
    const enemy = front('enemy');
    if (player !== undefined && enemy !== undefined) return (player + enemy) / 2;
    const base = this.world.sides.player.base;
    return player ?? enemy ?? base.x - this.world.config.camp.offset;
  }

  /** Eases the camera towards the battle focus. */
  private followFocus(frameSeconds: number, speed: number): void {
    const camera = this.renderer.camera;
    const target = this.battleFocus() - camera.viewWidth / 2;
    camera.x = lerp(camera.x, target, Math.min(1, frameSeconds * speed));
    camera.clamp();
  }

  // --- Player actions --------------------------------------------------------

  private cycleSpeed(): number {
    this.speedIndex = (this.speedIndex + 1) % SPEEDS.length;
    const speed = SPEEDS[this.speedIndex] ?? 1;
    this.loop.timeScale = speed;
    return speed;
  }

  /** Moves the view to a spot the player asked for, and stops following the battle. */
  private lookAt(worldX: number): void {
    this.followBattle = false;
    this.renderer.camera.centerOn(worldX);
  }

  /**
   * Keyboard shortcuts: 1–9 construct a building on the selected plot, F
   * toggles the automatic camera, P/Esc pauses.
   */
  private onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
      return;
    }
    if (this.state !== 'playing' || event.repeat) return;

    if (event.key.toLowerCase() === 'f') {
      this.followBattle = !this.followBattle;
      return;
    }
    const index = Number(event.key) - 1;
    if (Number.isInteger(index) && index >= 0) this.hud?.buildByIndex(index);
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
      orientation: this.settings.orientation,
      onOrientationChange: (orientation) => {
        this.settings.orientation = orientation;
        saveSettings(this.settings);
        this.orientation.set(orientation);
      },
      onPlay: () => this.startGame(),
      onInstall: canInstall() ? () => void promptInstall() : undefined,
      installHint,
    });
  }
}
