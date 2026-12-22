import type { BaseArt, Ctx } from '@/render/art';
import { circle, ellipse, limb, polygon } from '@/render/draw';
import {
  BONE,
  BONE_DARK,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from './palette';

/**
 * Stone Age base: a cave dwelling in a rock outcrop, guarded by a palisade, a
 * stone turret on the rock for the built-in tower weapon, and a timber
 * watchtower whose platforms carry the turrets that are bought. Cracks appear in the
 * rock as the base loses health.
 *
 * Layout (origin on the ground at the base centre, front = +x):
 * rock from -66 to 44, cave mouth around x = 20, palisade at the front edge,
 * tower centred on `pose.platformX`.
 */
export const stoneAgeBaseArt: BaseArt = (ctx, pose) => {
  const { palette, time } = pose;

  // --- Banner pole behind the rock ---
  limb(ctx, -46, -60, -46, -132, 2.4, WOOD_DARK);
  const wave = Math.sin(time * 2.4) * 2.2;
  polygon(ctx, [-45, -131, -20, -125 + wave, -45, -111], palette.primary);
  polygon(ctx, [-45, -131, -32, -128 + wave * 0.5, -45, -121], palette.light);
  circle(ctx, -46, -133, 2.4, BONE);

  // --- Rock outcrop ---
  polygon(ctx, [-68, 0, -62, -34, -48, -62, -26, -82, -2, -88, 22, -78, 36, -54, 46, 0], STONE);
  polygon(ctx, [-48, -62, -26, -82, -2, -88, 22, -78, 4, -66, -24, -64], STONE_LIGHT);
  polygon(ctx, [-68, 0, -62, -34, -48, -62, -44, -30, -50, 0], STONE_DARK);
  polygon(ctx, [22, -78, 36, -54, 46, 0, 36, 0, 30, -44], STONE_DARK);
  // Moss/grass on top.
  ellipse(ctx, -14, -84, 14, 3.2, '#6f8f3f');
  ellipse(ctx, 6, -84, 9, 2.6, '#7fa049');

  // --- Cave mouth with a flickering fire inside ---
  ctx.fillStyle = '#1f1612';
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.quadraticCurveTo(-6, -44, 14, -46);
  ctx.quadraticCurveTo(34, -44, 32, 0);
  ctx.closePath();
  ctx.fill();
  const flicker = 0.75 + Math.sin(time * 9) * 0.12 + Math.sin(time * 23) * 0.08;
  ctx.fillStyle = `rgba(255, 150, 50, ${0.28 * flicker})`;
  ctx.beginPath();
  ctx.ellipse(12, -6, 13, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  polygon(ctx, [8, 0, 12, -9 * flicker - 3, 16, 0], '#ffb13b');
  polygon(ctx, [10.5, 0, 12.4, -5 * flicker - 1, 14, 0], '#fff0a8');
  // Tusks framing the entrance.
  ctx.lineCap = 'round';
  for (const [x, bend, color] of [
    [-5, 10, BONE_DARK],
    [33, -10, BONE],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x - bend * 0.4, -30, x + bend, -52);
    ctx.stroke();
  }

  // --- A squat stone turret on the rock for the built-in tower weapon ---
  if (pose.tower) {
    const x = pose.tower.x;
    const top = pose.tower.height;
    polygon(
      ctx,
      [x - 17, -78, x - 15, -top + 3, x - 12, -top, x + 12, -top, x + 15, -top + 3, x + 18, -76],
      STONE,
    );
    polygon(
      ctx,
      [x + 6, -top, x + 12, -top, x + 15, -top + 3, x + 18, -76, x + 9, -78],
      STONE_DARK,
    );
    polygon(ctx, [x - 12, -top, x + 12, -top, x + 9, -top + 4, x - 10, -top + 4], STONE_LIGHT);
    ctx.strokeStyle = 'rgba(40, 36, 32, 0.4)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 15, -top + 9);
    ctx.lineTo(x + 15, -top + 9);
    ctx.moveTo(x - 5, -top + 4);
    ctx.lineTo(x - 4, -top + 9);
    ctx.moveTo(x + 3, -top + 9);
    ctx.lineTo(x + 4, -top + 15);
    ctx.stroke();
    // Battlement stones at the edges.
    circle(ctx, x - 13, -top - 1.6, 3.4, STONE);
    circle(ctx, x + 13, -top - 1.6, 3.6, STONE_LIGHT);
    circle(ctx, x + 14.5, -top + 2.4, 2.6, STONE);
  }

  drawDamage(ctx, pose.health);

  // --- Palisade at the front edge ---
  for (let i = 0; i < 4; i++) {
    const x = pose.halfWidth - 15 + i * 5.2;
    const top = -19 - (i % 2) * 4;
    polygon(
      ctx,
      [x - 2.3, 0, x - 1.2, top + 5, x + 1.6, top - 4, x + 3.2, top + 5, x + 2.6, 0],
      i % 2 ? WOOD : WOOD_DARK,
    );
  }
  limb(ctx, pose.halfWidth - 17, -9, pose.halfWidth + 3, -9, 1.4, '#c9b182');

  // --- Watchtower with one platform per unlocked turret slot ---
  const top = pose.platformHeights[pose.platformHeights.length - 1];
  if (top !== undefined) {
    const x = pose.platformX;
    const left = x - 13;
    const right = x + 13;
    limb(ctx, left - 2, 0, left, -top, 3.4, WOOD_DARK);
    limb(ctx, right + 2, 0, right, -top, 3.4, WOOD);
    // Cross braces between ground/platform levels.
    let from = 0;
    pose.platformHeights.forEach((height, index) => {
      const a = index % 2 === 0 ? left : right;
      const b = index % 2 === 0 ? right : left;
      limb(ctx, a, -from - 4, b, -height + 4, 1.6, WOOD_DARK);
      from = height;
    });
    for (const height of pose.platformHeights) {
      ctx.fillStyle = WOOD_LIGHT;
      ctx.fillRect(left - 5, -height, right - left + 10, 3.6);
      ctx.fillStyle = WOOD_DARK;
      ctx.fillRect(left - 5, -height + 3.6, right - left + 10, 1.4);
      // Lashings.
      ctx.fillStyle = '#c9b182';
      ctx.fillRect(left - 1.8, -height - 0.6, 3.6, 4.8);
      ctx.fillRect(right - 1.8, -height - 0.6, 3.6, 4.8);
    }
  }
};

/** Cracks that grow as health drops below 70 %, 45 % and 20 %. */
function drawDamage(ctx: Ctx, health: number): void {
  ctx.strokeStyle = 'rgba(30, 24, 20, 0.75)';
  ctx.lineWidth = 1.3;
  ctx.lineJoin = 'round';
  const crack = (coords: readonly number[]): void => {
    ctx.beginPath();
    ctx.moveTo(coords[0] ?? 0, coords[1] ?? 0);
    for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i] ?? 0, coords[i + 1] ?? 0);
    ctx.stroke();
  };
  if (health < 0.7) crack([-30, -78, -34, -62, -27, -52, -33, -40]);
  if (health < 0.45) {
    crack([10, -82, 14, -68, 8, -60]);
    crack([-52, -44, -44, -34, -50, -22, -42, -12]);
  }
  if (health < 0.2) {
    crack([-27, -52, -16, -48, -12, -38]);
    crack([-60, -20, -54, -10, -58, 0]);
    crack([36, -40, 30, -30, 38, -18]);
  }
}
