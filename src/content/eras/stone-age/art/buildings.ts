import type { BuildingArt, Ctx, TeamPalette } from '@/render/art';
import { circle, ellipse, groundShadow, limb, polygon } from '@/render/draw';
import {
  BONE,
  BONE_DARK,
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
 * Stone Age camp buildings. Each one hints at the unit it sends out: spears
 * lean against the hunters' hut, rocks are piled at the throwers' camp and
 * tusks crown the mammoth pen.
 *
 * Origin on the ground at the centre of the plot, entrance towards +x.
 */

/** A small team-coloured pennant on a pole, so camps can be told apart. */
function pennant(ctx: Ctx, x: number, top: number, palette: TeamPalette, time: number): void {
  limb(ctx, x, top + 14, x, top, 1.4, WOOD_DARK);
  const wave = Math.sin(time * 3 + x) * 1.2;
  polygon(ctx, [x, top, x + 10, top + 3 + wave, x, top + 7], palette.primary);
}

/** Hunters' hut: a hide tent with spears leaning against it. */
export const huntersHutArt: BuildingArt = (ctx, pose) => {
  groundShadow(ctx, 0, 22);
  // Poles sticking out of the top.
  limb(ctx, -4, -30, 5, -44, 1.6, WOOD_DARK);
  limb(ctx, 4, -30, -5, -44, 1.6, WOOD);
  // Hide cover: a lit front and a shaded back.
  polygon(ctx, [-19, 0, 0, -37, 19, 0], FUR);
  polygon(ctx, [-19, 0, 0, -37, -4, 0], FUR_DARK);
  polygon(ctx, [0, -37, 5, -22, 19, 0, 12, 0], FUR_LIGHT);
  // Stitched seams.
  ctx.strokeStyle = ROPE;
  ctx.lineWidth = 0.9;
  ctx.setLineDash([2, 2.4]);
  ctx.beginPath();
  ctx.moveTo(-9, -18);
  ctx.lineTo(-13, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  // Entrance.
  polygon(ctx, [1, 0, 7, -17, 13, 0], '#2a1c12');
  // Spears leaning on the tent.
  limb(ctx, -15, 0, -7, -41, 1.3, WOOD_LIGHT);
  polygon(ctx, [-8.6, -40, -6.4, -47, -5.2, -40.4], STONE_LIGHT);
  limb(ctx, -20, 0, -11, -36, 1.3, WOOD);
  polygon(ctx, [-12.6, -35, -10.4, -42, -9.2, -35.4], STONE);
  pennant(ctx, 2, -52, pose.palette, pose.time);
};

/** Throwers' camp: a pile of throwing stones beside a hide windbreak. */
export const throwersCampArt: BuildingArt = (ctx, pose) => {
  groundShadow(ctx, 0, 22);
  // Windbreak: a hide stretched between two posts.
  limb(ctx, -18, 0, -16, -30, 2.2, WOOD_DARK);
  limb(ctx, 2, 0, 0, -32, 2.2, WOOD);
  polygon(ctx, [-16, -29, 0, -31, 1, -8, -17, -6], FUR);
  polygon(ctx, [-16, -29, 0, -31, 0, -24, -16, -22], FUR_LIGHT);
  ctx.fillStyle = ROPE;
  ctx.fillRect(-17.4, -29.5, 2.8, 3);
  ctx.fillRect(-1.4, -31.5, 2.8, 3);
  // Slings hanging from the top edge.
  limb(ctx, -10, -27, -10, -16, 0.9, ROPE);
  limb(ctx, -5, -28, -5, -15, 0.9, ROPE);
  ellipse(ctx, -10, -15, 2, 1.4, WOOD_DARK);
  ellipse(ctx, -5, -14, 2, 1.4, WOOD_DARK);
  // The stone pile.
  const stones: readonly (readonly [number, number, number, string])[] = [
    [6, -4, 5, STONE_DARK],
    [15, -4, 5.4, STONE],
    [10.5, -11, 5, STONE],
    [19, -11, 3.6, STONE_DARK],
    [14, -17, 3.8, STONE_LIGHT],
    [3, -10, 3.2, STONE_LIGHT],
  ];
  for (const [x, y, r, color] of stones) circle(ctx, x, y, r, color);
  circle(ctx, 9, -13, 1.4, STONE_LIGHT);
  pennant(ctx, -17, -44, pose.palette, pose.time);
};

/** Mammoth pen: a heavy palisade with a gate of crossed tusks. */
export const mammothPenArt: BuildingArt = (ctx, pose) => {
  groundShadow(ctx, 0, 25, 0.26);
  // Back fence.
  for (let i = 0; i < 7; i++) {
    const x = -20 + i * 6.4;
    const top = -27 - (i % 2) * 3;
    polygon(
      ctx,
      [x - 2.4, -4, x - 1.4, top + 4, x + 0.6, top - 2, x + 2.8, top + 4, x + 2.6, -4],
      WOOD_DARK,
    );
  }
  // A shaggy back showing above the fence.
  ellipse(ctx, -3, -22, 14, 9, FUR_DARK);
  ellipse(ctx, -6, -25, 9, 5, FUR);
  // Front fence.
  for (let i = 0; i < 6; i++) {
    const x = -22 + i * 6.2;
    const top = -19 - ((i + 1) % 2) * 3;
    polygon(
      ctx,
      [x - 2.6, 0, x - 1.4, top + 4, x + 0.6, top - 2, x + 3, top + 4, x + 2.8, 0],
      i % 2 ? WOOD : WOOD_LIGHT,
    );
  }
  limb(ctx, -24, -10, 12, -10, 1.6, ROPE);
  // Tusk gate at the front.
  ctx.lineCap = 'round';
  for (const [x, bend, color] of [
    [13, 7, BONE_DARK],
    [24, -7, BONE],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x - bend * 0.5, -22, x + bend, -38);
    ctx.stroke();
  }
  pennant(ctx, -21, -45, pose.palette, pose.time);
};
