import type { AiDifficulty } from '@/ai/profiles';
import { AI_PROFILES } from '@/ai/profiles';
import { APP } from '@/config/app';
import type { Side } from '@/sim/world';
import { el, setClass } from './dom';
import type { OrientationChoice } from './OrientationController';
import { ORIENTATION_CHOICES } from './OrientationController';
import { STRINGS } from './strings';

/**
 * Full-screen overlays: main menu, pause and game over. Each function builds
 * and returns one overlay element; the `App` decides when to show it.
 */

export interface MainMenuOptions {
  difficulty: AiDifficulty;
  onDifficultyChange(difficulty: AiDifficulty): void;
  orientation: OrientationChoice;
  onOrientationChange(orientation: OrientationChoice): void;
  onPlay(): void;
  /** Present when the browser offers an install prompt. */
  onInstall?: () => void;
  /** Extra line under the buttons (install hints, offline status). */
  installHint?: string;
}

/** A row of mutually exclusive buttons, one of which is active. */
function createChoices<T extends string>(
  ids: readonly T[],
  label: (id: T) => string,
  current: T,
  onChange: (id: T) => void,
): HTMLElement {
  const buttons = ids.map((id) => {
    const button = el('button', {
      class: 'choice',
      text: label(id),
      attrs: { type: 'button' },
      onClick: () => {
        onChange(id);
        for (const other of buttons) setClass(other.button, 'is-active', other.id === id);
      },
    });
    setClass(button, 'is-active', id === current);
    return { id, button };
  });
  return el(
    'div',
    { class: 'choices' },
    buttons.map((entry) => entry.button),
  );
}

export function createMainMenu(options: MainMenuOptions): HTMLElement {
  const actions: HTMLElement[] = [
    el('button', {
      class: 'btn btn--primary',
      text: STRINGS.menu.play,
      attrs: { type: 'button' },
      onClick: options.onPlay,
    }),
  ];
  if (options.onInstall) {
    actions.push(
      el('button', {
        class: 'btn',
        text: STRINGS.menu.install,
        attrs: { type: 'button' },
        onClick: options.onInstall,
      }),
    );
  }

  return el('div', { class: 'overlay overlay--menu' }, [
    el('div', { class: 'card card--menu' }, [
      el('div', { class: 'menu__intro' }, [
        el('h1', { class: 'title', text: APP.name }),
        el('p', { class: 'tagline', text: STRINGS.menu.tagline }),
        el(
          'ul',
          { class: 'howto' },
          STRINGS.menu.howTo.map((line) => el('li', { text: line })),
        ),
      ]),
      el('div', { class: 'menu__actions' }, [
        el('div', { class: 'field-label', text: STRINGS.menu.difficulty }),
        createChoices(
          Object.keys(AI_PROFILES) as AiDifficulty[],
          (id) => AI_PROFILES[id].name,
          options.difficulty,
          options.onDifficultyChange,
        ),
        el('div', { class: 'field-label', text: STRINGS.menu.orientation }),
        createChoices(
          ORIENTATION_CHOICES,
          (id) => STRINGS.menu.orientations[id],
          options.orientation,
          options.onOrientationChange,
        ),
        ...actions,
        ...(options.installHint ? [el('p', { class: 'hint', text: options.installHint })] : []),
        el('p', {
          class: 'hint hint--version',
          text: `${STRINGS.menu.version} ${__APP_VERSION__}`,
        }),
      ]),
    ]),
  ]);
}

export function createPauseMenu(actions: {
  onResume(): void;
  onRestart(): void;
  onQuit(): void;
}): HTMLElement {
  return el('div', { class: 'overlay' }, [
    el('div', { class: 'card' }, [
      el('h2', { class: 'card__title', text: STRINGS.pause.title }),
      el('button', {
        class: 'btn btn--primary',
        text: STRINGS.pause.resume,
        attrs: { type: 'button' },
        onClick: actions.onResume,
      }),
      el('button', {
        class: 'btn',
        text: STRINGS.pause.restart,
        attrs: { type: 'button' },
        onClick: actions.onRestart,
      }),
      el('button', {
        class: 'btn',
        text: STRINGS.pause.quit,
        attrs: { type: 'button' },
        onClick: actions.onQuit,
      }),
    ]),
  ]);
}

export function createGameOverScreen(options: {
  victory: boolean;
  seconds: number;
  /** Number of waves launched during the match. */
  waves: number;
  player: Side;
  onAgain(): void;
  onQuit(): void;
}): HTMLElement {
  const text = STRINGS.gameOver;
  const minutes = Math.floor(options.seconds / 60);
  const seconds = Math.floor(options.seconds % 60);
  const stat = (label: string, value: string): HTMLElement =>
    el('div', { class: 'stat' }, [
      el('span', { class: 'stat__label', text: label }),
      el('span', { class: 'stat__value', text: value }),
    ]);

  return el(
    'div',
    { class: `overlay ${options.victory ? 'overlay--victory' : 'overlay--defeat'}` },
    [
      el('div', { class: 'card' }, [
        el('h2', { class: 'card__title', text: options.victory ? text.victory : text.defeat }),
        el('p', { class: 'tagline', text: options.victory ? text.victoryText : text.defeatText }),
        el('div', { class: 'stats' }, [
          stat(text.time, `${minutes}:${String(seconds).padStart(2, '0')}`),
          stat(text.waves, String(options.waves)),
          stat(text.kills, String(options.player.stats.kills)),
          stat(text.losses, String(options.player.stats.losses)),
        ]),
        el('button', {
          class: 'btn btn--primary',
          text: text.again,
          attrs: { type: 'button' },
          onClick: options.onAgain,
        }),
        el('button', {
          class: 'btn',
          text: text.quit,
          attrs: { type: 'button' },
          onClick: options.onQuit,
        }),
      ]),
    ],
  );
}
