import { TEAMS } from '@/sim/types';
import type { Team } from '@/sim/types';
import { el, setClass, setText } from '../dom';
import { STRINGS } from '../strings';
import { ICON_FOLLOW, ICON_GOLD, ICON_PAUSE } from '../svg';
import type { HudContext, HudPart } from './types';

export interface TopBarActions {
  onPause(): void;
  /** Cycles the game speed and returns the new multiplier. */
  onCycleSpeed(): number;
  /** Scroll the camera to a base. */
  onJumpToBase(team: Team): void;
  /** Turns "the camera follows the fighting" on or off. */
  onToggleFollow(): void;
  /** Whether the camera currently follows the fighting. */
  isFollowing(): boolean;
}

/** Gold, both bases' health, camera follow, speed and pause — always visible along the top. */
export function createTopBar(_context: HudContext, actions: TopBarActions): HudPart {
  const gold = el('span', { class: 'pill__value', text: '0' });

  const fills = {} as Record<Team, HTMLElement>;
  const bars = TEAMS.map((team) => {
    const fill = el('span', { class: 'basebar__fill' });
    fills[team] = fill;
    return el(
      'button',
      {
        class: `basebar basebar--${team}`,
        attrs: { type: 'button', 'aria-label': STRINGS.hud[team === 'player' ? 'you' : 'enemy'] },
        onClick: () => actions.onJumpToBase(team),
      },
      [
        fill,
        el('span', {
          class: 'basebar__label',
          text: STRINGS.hud[team === 'player' ? 'you' : 'enemy'],
        }),
      ],
    );
  });

  const follow = el('button', {
    class: 'iconbtn iconbtn--toggle',
    html: ICON_FOLLOW,
    attrs: { type: 'button', 'aria-label': STRINGS.hud.follow, title: STRINGS.hud.follow },
    onClick: actions.onToggleFollow,
  });
  const speed = el('button', {
    class: 'iconbtn',
    text: '1×',
    attrs: { type: 'button', 'aria-label': STRINGS.hud.speed },
    onClick: () => setText(speed, `${actions.onCycleSpeed()}×`),
  });
  const pause = el('button', {
    class: 'iconbtn',
    html: ICON_PAUSE,
    attrs: { type: 'button', 'aria-label': STRINGS.hud.pause },
    onClick: actions.onPause,
  });

  const element = el('div', { class: 'hud-top' }, [
    el('div', { class: 'hud-top__group' }, [
      el('div', { class: 'pill pill--gold' }, [
        el('span', { class: 'pill__icon', html: ICON_GOLD }),
        gold,
      ]),
    ]),
    el('div', { class: 'hud-top__group hud-top__bases' }, bars),
    el('div', { class: 'hud-top__group' }, [follow, speed, pause]),
  ]);

  const lastHealth: Record<Team, number> = { player: -1, enemy: -1 };

  return {
    element,
    update(world) {
      const side = world.sides.player;
      setText(gold, String(Math.floor(side.gold)));
      setClass(follow, 'is-active', actions.isFollowing());
      for (const team of TEAMS) {
        const base = world.sides[team].base;
        const percent = Math.ceil((base.hp / base.maxHp) * 100);
        if (percent !== lastHealth[team]) {
          lastHealth[team] = percent;
          fills[team].style.width = `${percent}%`;
        }
      }
    },
  };
}
