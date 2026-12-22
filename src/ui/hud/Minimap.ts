import { clamp } from '@/core/math';
import { horizontalFraction } from '@/input/screenSpace';
import { TEAM_PALETTES } from '@/render/art';
import type { Camera } from '@/render/Camera';
import { MAX_PIXEL_RATIO } from '@/render/layout';
import { TEAMS } from '@/sim/types';
import type { World } from '@/sim/world';
import { el } from '../dom';
import { STRINGS } from '../strings';
import type { HudPart } from './types';

/** Height of the strip in CSS pixels; keep in sync with `.minimap` in main.css. */
const HEIGHT = 18;

/**
 * A thin overview of the whole battlefield: both bases with their health, every
 * unit as a dot, and a frame showing what the main view currently displays.
 * Tap or drag on it to look somewhere else.
 *
 * On a phone held upright the main view shows less than half the lane, so this
 * is what tells the player where the front is.
 */
export function createMinimap(
  world: World,
  camera: Camera,
  /** Called with a world x when the player points at the strip. */
  onPanTo: (worldX: number) => void,
): HudPart {
  const canvas = el('canvas', {
    class: 'minimap',
    attrs: { 'aria-label': STRINGS.hud.minimap, role: 'img' },
  });
  const ctx = canvas.getContext('2d');
  let width = 0;
  let ratio = 1;

  const panFromEvent = (event: PointerEvent): void => {
    const fraction = horizontalFraction(event, canvas);
    if (fraction !== null) onPanTo(clamp(fraction, 0, 1) * world.config.worldWidth);
  };
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    panFromEvent(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (canvas.hasPointerCapture(event.pointerId)) panFromEvent(event);
  });

  return {
    element: canvas,
    update(current) {
      if (!ctx) return;
      const cssWidth = canvas.clientWidth;
      if (cssWidth === 0) return;
      const nextRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      if (cssWidth !== width || nextRatio !== ratio) {
        width = cssWidth;
        ratio = nextRatio;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(HEIGHT * ratio);
      }

      const scale = width / current.config.worldWidth;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = '#20150d';
      ctx.fillRect(0, 0, width, HEIGHT);
      // The ground and the middle of the field.
      ctx.fillStyle = '#4a3a22';
      ctx.fillRect(0, HEIGHT - 4, width, 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(width / 2 - 0.5, 0, 1, HEIGHT);

      for (const team of TEAMS) {
        const side = current.sides[team];
        const palette = TEAM_PALETTES[team];
        // Base: a block whose bright part shrinks with its health.
        const x = side.base.x * scale;
        const health = clamp(side.base.hp / side.base.maxHp, 0, 1);
        ctx.fillStyle = palette.dark;
        ctx.fillRect(x - 4, 2, 8, HEIGHT - 4);
        ctx.fillStyle = palette.primary;
        ctx.fillRect(x - 4, 2 + (HEIGHT - 4) * (1 - health), 8, (HEIGHT - 4) * health);

        // Outpost: a thin bar across the lane while its wall stands.
        const outpost = side.outpost;
        if (outpost && outpost.hp > 0) {
          const bar = (HEIGHT - 6) * clamp(outpost.hp / outpost.maxHp, 0, 1);
          ctx.fillStyle = palette.dark;
          ctx.fillRect(outpost.x * scale - 1.5, 3, 3, HEIGHT - 6);
          ctx.fillStyle = palette.primary;
          ctx.fillRect(outpost.x * scale - 1.5, 3 + (HEIGHT - 6 - bar), 3, bar);
        }

        ctx.fillStyle = palette.light;
        for (const unit of current.units) {
          if (unit.team !== team || unit.state === 'dying') continue;
          const size = unit.def.radius > 15 ? 3 : 2;
          ctx.fillRect(unit.x * scale - size / 2, 4 + unit.row * 3, size, size);
        }
      }

      // What the main view shows.
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        camera.x * scale + 0.5,
        0.5,
        Math.max(4, camera.viewWidth * scale - 1),
        HEIGHT - 1,
      );
    },
  };
}
