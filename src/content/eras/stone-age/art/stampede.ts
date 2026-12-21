import { clamp } from '@/core/math';
import type { AbilityArt, Ctx } from '@/render/art';
import { circle, ellipse, groundShadow, limb, polygon } from '@/render/draw';
import type { StampedeState } from '@/sim/abilities/stampede';
import { directionOf } from '@/sim/types';
import { BONE, BONE_DARK } from './palette';

const HIDE = '#4a3020';
const HIDE_DARK = '#33200f';
const HIDE_LIGHT = '#6b4a30';

/** One galloping aurochs, facing +x, origin on the ground under its belly. */
function drawAurochs(ctx: Ctx, gallop: number): void {
  const stretch = Math.sin(gallop); // -1 gathered … +1 fully stretched.
  const hop = -Math.abs(Math.cos(gallop)) * 3;

  groundShadow(ctx, 0, 15);
  ctx.save();
  ctx.translate(0, hop);

  // Legs: far pair darker, both pairs scissoring with the gallop.
  for (const [color, phase] of [
    [HIDE_DARK, 0.6],
    [HIDE, 0],
  ] as const) {
    const s = Math.sin(gallop + phase);
    limb(ctx, -9, -12, -9 - s * 8, -1 - hop, 3, color);
    limb(ctx, 9, -12, 9 + s * 8, -1 - hop, 3, color);
  }

  // Tail streaming behind.
  limb(ctx, -15, -20, -21 - stretch, -23 + stretch * 2, 1.6, HIDE_DARK);

  // Body, massive shoulders, lowered head.
  ellipse(ctx, 0, -17, 16, 8.5, HIDE);
  ellipse(ctx, 8, -21, 9, 8, HIDE);
  ellipse(ctx, -2, -22, 10, 3, HIDE_LIGHT);
  polygon(ctx, [12, -24, 22, -20, 24, -12, 18, -9, 12, -13], HIDE_DARK);
  // Horns sweeping forward.
  ctx.lineCap = 'round';
  for (const [offset, color] of [
    [-1.5, BONE_DARK],
    [0, BONE],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(17, -22 + offset);
    ctx.quadraticCurveTo(22, -29 + offset, 28, -24 + offset);
    ctx.stroke();
  }
  circle(ctx, 20, -17, 0.9, '#f4d9a0'); // Eye.
  ctx.restore();
}

/** Fixed herd formation: where each animal runs relative to the herd's front. */
const HERD: readonly { back: number; lane: number; scale: number; phase: number }[] = [
  { back: 0.02, lane: 3, scale: 1.05, phase: 0 },
  { back: 0.14, lane: -5, scale: 0.92, phase: 1.9 },
  { back: 0.27, lane: 6, scale: 1.1, phase: 4.1 },
  { back: 0.38, lane: -2, scale: 0.98, phase: 2.8 },
  { back: 0.52, lane: 5, scale: 0.9, phase: 0.9 },
  { back: 0.63, lane: -6, scale: 1.08, phase: 5.2 },
  { back: 0.77, lane: 1, scale: 0.95, phase: 3.4 },
  { back: 0.9, lane: -4, scale: 1.02, phase: 1.2 },
];

export const stampedeArt: AbilityArt = {
  icon(ctx, size) {
    // A charging aurochs head.
    ctx.save();
    ctx.translate(size * 0.5, size * 0.54);
    ctx.scale(size / 40, size / 40);
    ellipse(ctx, 0, 2, 9.5, 11, HIDE);
    ellipse(ctx, 0, 9, 6.5, 5.5, HIDE_LIGHT);
    polygon(ctx, [-4, -10, 4, -10, 2.5, -4, -2.5, -4], HIDE_DARK);
    ctx.lineCap = 'round';
    ctx.strokeStyle = BONE;
    ctx.lineWidth = 3.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 7, -6);
      ctx.quadraticCurveTo(side * 17, -8, side * 15, -17);
      ctx.stroke();
    }
    circle(ctx, -4, 0.5, 1.5, '#f4d9a0');
    circle(ctx, 4, 0.5, 1.5, '#f4d9a0');
    circle(ctx, -2.5, 9.5, 1.2, HIDE_DARK);
    circle(ctx, 2.5, 9.5, 1.2, HIDE_DARK);
    ctx.restore();
  },

  draw(ctx, active, world, groundY, time) {
    const state = active.state as StampedeState;
    const params = active.def.params as { length: number };
    const dir = directionOf(active.team);
    const startX = world.sides[active.team].base.x - dir * world.config.baseHalfWidth;

    // Draw from the back lane to the front lane so nearer animals overlap farther ones.
    const herd = [...HERD].sort((a, b) => a.lane - b.lane);
    for (const animal of herd) {
      const x = state.frontX - dir * animal.back * params.length;
      const travelled = (x - startX) * dir;
      const remaining = (state.endX - x) * dir;
      // Fade in while emerging from behind the own base, fade out at the enemy base.
      const alpha = clamp(travelled / 70, 0, 1) * clamp(remaining / 50, 0, 1);
      if (alpha <= 0) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, groundY + animal.lane);
      ctx.scale(dir * animal.scale, animal.scale);
      // Dust kicked up behind the hooves.
      for (let i = 0; i < 3; i++) {
        const t = (time * 2.2 + animal.phase + i / 3) % 1;
        circle(ctx, -14 - t * 22, -3 - t * 9, 3 + t * 6, `rgba(214, 190, 150, ${0.45 * (1 - t)})`);
      }
      drawAurochs(ctx, time * 15 + animal.phase);
      ctx.restore();
    }
  },
};
