import type { Ctx, OutpostArt } from '@/render/art';
import { circle, ellipse, limb, polygon } from '@/render/draw';
import {
  FUR,
  FUR_DARK,
  FUR_LIGHT,
  ROPE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from './palette';

/**
 * Stone Age outpost: a dry-stone wall bristling with sharpened stakes, and a
 * timber guard tower with a hide roof behind it. The wall loses stones as it
 * is battered, and both end as a heap of rubble.
 *
 * Origin on the ground at the centre of the wall; the enemy is towards +x.
 */
export const stoneAgeOutpostArt: OutpostArt = {
  tower(ctx, pose) {
    const x = pose.towerX;
    const top = pose.towerHeight;
    if (pose.health <= 0) {
      drawTowerRuin(ctx, x);
      return;
    }

    const left = x - 11;
    const right = x + 11;
    // Legs, splayed a little, and the braces between them.
    limb(ctx, left - 3, 0, left, -top, 3.4, WOOD_DARK);
    limb(ctx, right + 3, 0, right, -top, 3.4, WOOD);
    limb(ctx, left - 2, -5, right, -top * 0.5, 1.6, WOOD_DARK);
    limb(ctx, right + 2, -top * 0.5 - 3, left, -top + 5, 1.6, WOOD_DARK);
    // A ladder up the back.
    limb(ctx, left - 9, 0, left - 4, -top, 1.4, WOOD_LIGHT);
    for (let rung = 1; rung <= 5; rung++) {
      const y = (-top * rung) / 6;
      limb(ctx, left - 9 + rung * 0.8, y, left - 2.6 + rung * 0.4, y, 1, WOOD_LIGHT);
    }

    // Roof: a hide stretched over two poles, with the side's pennant on top.
    limb(ctx, left, -top, left, -top - 30, 1.8, WOOD_DARK);
    limb(ctx, right, -top, right, -top - 30, 1.8, WOOD_DARK);
    polygon(
      ctx,
      [
        left - 7,
        -top - 27,
        x,
        -top - 39,
        right + 7,
        -top - 27,
        right + 4,
        -top - 25,
        left - 4,
        -top - 25,
      ],
      FUR,
    );
    polygon(
      ctx,
      [left - 7, -top - 27, x, -top - 39, x - 2, -top - 33, left - 2, -top - 26],
      FUR_LIGHT,
    );
    polygon(
      ctx,
      [right + 7, -top - 27, right + 4, -top - 25, left - 4, -top - 25, left - 5, -top - 26.4],
      FUR_DARK,
    );
    limb(ctx, x, -top - 38, x, -top - 54, 1.6, WOOD_DARK);
    const wave = Math.sin(pose.time * 2.6) * 1.6;
    polygon(ctx, [x, -top - 54, x + 15, -top - 50 + wave, x, -top - 44], pose.palette.primary);
    polygon(ctx, [x, -top - 54, x + 7, -top - 52 + wave * 0.5, x, -top - 49], pose.palette.light);

    // The platform the guard stands on, with a breastwork of stakes at the front.
    ctx.fillStyle = WOOD_LIGHT;
    ctx.fillRect(left - 5, -top, right - left + 10, 3.6);
    ctx.fillStyle = WOOD_DARK;
    ctx.fillRect(left - 5, -top + 3.6, right - left + 10, 1.4);
    ctx.fillStyle = ROPE;
    ctx.fillRect(left - 1.8, -top - 0.6, 3.6, 4.8);
    ctx.fillRect(right - 1.8, -top - 0.6, 3.6, 4.8);
  },

  wall(ctx, pose) {
    const w = pose.halfWidth;
    if (pose.health <= 0) {
      drawRubble(ctx, w, pose.index);
      return;
    }
    // The wall sinks as it is battered: full height, then two lower stages.
    const stage = pose.health > 0.66 ? 0 : pose.health > 0.33 ? 1 : 2;
    const h = [27, 22, 16][stage] ?? 27;
    // Each stretch is built a little differently.
    const odd = pose.index % 2 === 1;

    ellipse(ctx, 1, 0.5, w + 7, 3.4, 'rgba(40, 28, 14, 0.22)');

    // Body of the wall: lit top, shaded front (the side facing the enemy).
    polygon(ctx, [-w - 2, 0, -w, -h * 0.55, -w + 3, -h, w - 3, -h, w, -h * 0.5, w + 2, 0], STONE);
    polygon(
      ctx,
      [w - 3, -h, w, -h * 0.5, w + 2, 0, w - 5, 0, w - 7, -h * 0.5, w - 8, -h],
      STONE_DARK,
    );
    polygon(ctx, [-w + 3, -h, w - 3, -h, w - 6, -h + 5, -w + 6, -h + 5], STONE_LIGHT);

    // Joints between the stones.
    ctx.strokeStyle = 'rgba(40, 36, 32, 0.4)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const [level, shift] of [
      [0.34, odd ? 3 : -2],
      [0.66, odd ? -3 : 2],
    ] as const) {
      const y = -h * level;
      ctx.moveTo(-w - 1, y);
      ctx.lineTo(w, y);
      for (let x = -w + 5 + shift; x < w - 2; x += 8) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + 1, y + h * 0.3);
      }
    }
    ctx.stroke();

    // Loose stones along the top; some are knocked off as the wall takes damage.
    const stones = [3, 2, 1][stage] ?? 3;
    for (let i = 0; i < stones; i++) {
      const x = -w + 6 + i * 8 + (odd ? 2.5 : 0);
      const light = i % 2 === (odd ? 1 : 0);
      ellipse(
        ctx,
        x,
        -h - 0.6,
        4.2 - (i % 2),
        2.6 - (i % 2) * 0.4,
        light ? STONE_LIGHT : STONE_DARK,
      );
    }

    // Sharpened stakes pointing at the enemy.
    if (stage < 2) stake(ctx, w - 8, -h * 0.62, w + 11, -h - 5, odd ? WOOD : WOOD_LIGHT);
    stake(ctx, w - 6, -h * 0.22, w + 12, -h * 0.5, odd ? WOOD_DARK : WOOD);
    if (stage === 0 && pose.index === 0) {
      // A strip of cloth in the side's colour on the farthest stake.
      polygon(ctx, [w + 6, -h - 3, w + 2, -h + 6, w + 5, -h + 3], pose.palette.primary);
    }

    if (stage > 0) drawCracks(ctx, w, h, stage, odd);
  },
};

/** A pointed log from a thick butt to a tip. */
function stake(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.hypot(dx, dy) || 1;
  const nx = (-dy / length) * 1.9;
  const ny = (dx / length) * 1.9;
  polygon(ctx, [x0 - nx, y0 - ny, x1, y1, x0 + nx, y0 + ny], color);
}

function drawCracks(ctx: Ctx, w: number, h: number, stage: number, odd: boolean): void {
  ctx.strokeStyle = 'rgba(30, 24, 20, 0.7)';
  ctx.lineWidth = 1.1;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const x = odd ? -3 : 2;
  ctx.moveTo(x, -h);
  ctx.lineTo(x + 3, -h * 0.7);
  ctx.lineTo(x - 2, -h * 0.45);
  if (stage > 1) {
    ctx.lineTo(x + 2, -h * 0.2);
    ctx.moveTo(-w + 3, -h * 0.5);
    ctx.lineTo(-w + 7, -h * 0.3);
  }
  ctx.stroke();
}

/** What is left of one stretch of wall. */
function drawRubble(ctx: Ctx, w: number, index: number): void {
  const odd = index % 2 === 1;
  ellipse(ctx, 0, 0.5, w + 9, 3, 'rgba(40, 28, 14, 0.2)');
  const stones: readonly (readonly [number, number, number, string])[] = [
    [-w - 3, -2.2, 3.4, STONE_DARK],
    [-w + 5, -3.4, 4.6, STONE],
    [-1, -2.8, 3.8, STONE_LIGHT],
    [6, -4, 5, STONE],
    [w + 3, -2.4, 3.6, STONE_DARK],
    [w - 4, -6.6, 2.8, STONE_LIGHT],
  ];
  for (const [x, y, radius, color] of stones) circle(ctx, x + (odd ? 2 : -1), y, radius, color);
  // A broken stake among the stones.
  limb(ctx, odd ? -8 : -4, -1.5, odd ? 7 : 10, odd ? -6 : -3.5, 2.2, WOOD_DARK);
}

/** Broken stumps, a fallen plank and the torn roof. */
function drawTowerRuin(ctx: Ctx, x: number): void {
  ellipse(ctx, x, 1, 22, 3.4, 'rgba(40, 28, 14, 0.2)');
  polygon(ctx, [x - 16, 0, x - 15, -15, x - 13, -11, x - 11.5, -19, x - 10, 0], WOOD_DARK);
  polygon(ctx, [x + 10, 0, x + 10.5, -24, x + 12.5, -17, x + 14.5, -22, x + 16, 0], WOOD);
  limb(ctx, x - 20, -2, x + 8, -6, 3, WOOD_LIGHT);
  limb(ctx, x - 6, -1.5, x + 20, -2.5, 2.2, WOOD_DARK);
  polygon(ctx, [x - 4, -1, x + 4, -7, x + 15, -5, x + 19, -1], FUR);
  polygon(ctx, [x + 4, -7, x + 15, -5, x + 11, -3.4], FUR_LIGHT);
}
