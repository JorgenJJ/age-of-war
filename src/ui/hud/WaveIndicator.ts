import { clamp } from '@/core/math';
import { unitsPerWave, waveMultiplier } from '@/sim/queries';
import { el, setClass, setText } from '../dom';
import { STRINGS } from '../strings';
import type { HudContext, HudPart } from './types';

/**
 * Countdown to the next wave, with the number of units the player's camp will
 * send. The whole game moves to this beat, so it is always visible. Late in a
 * match it also shows how much stronger the next wave is than an early one
 * (`GameConfig.escalation`).
 */
export function createWaveIndicator(_context: HudContext): HudPart {
  const label = el('span', { class: 'wave__label' });
  const boost = el('span', { class: 'wave__boost', attrs: { title: STRINGS.hud.waveBoost } });
  const count = el('span', { class: 'wave__count' });
  const fill = el('span', { class: 'wave__fill' });
  const element = el('div', { class: 'wave', attrs: { role: 'status' } }, [
    el('span', { class: 'wave__bar' }, [fill]),
    el('span', { class: 'wave__text' }, [label, boost]),
    count,
  ]);

  let lastFraction = -1;

  return {
    element,
    update(world) {
      const wave = world.wave;
      const seconds = Math.max(0, Math.ceil(wave.timer));
      setText(label, `${STRINGS.hud.wave} ${wave.number + 1} · ${seconds} s`);
      setText(count, `${unitsPerWave(world.sides.player)} ${STRINGS.hud.unitsPerWave}`);
      const percent = Math.round((waveMultiplier(world, wave.number + 1) - 1) * 100);
      setText(boost, percent > 0 ? `+${percent} %` : '');

      // The first wave has its own, shorter countdown.
      const total = wave.number === 0 ? world.config.firstWaveDelay : world.config.waveInterval;
      const fraction = Math.round(clamp(1 - wave.timer / total, 0, 1) * 100) / 100;
      if (fraction !== lastFraction) {
        lastFraction = fraction;
        fill.style.transform = `scaleX(${fraction})`;
      }
      setClass(element, 'is-imminent', seconds <= 3);
    },
  };
}
