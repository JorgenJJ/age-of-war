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
 * lean against the hunters' hut, rocks are piled at the throwers' camp, a
 * lizard perches on its roost and tusks crown the mammoth pen.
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

/** Lizard roost: a nest of branches on a rock spire, with a lizard perched on it. */
export const lizardRoostArt: BuildingArt = (ctx, pose) => {
  groundShadow(ctx, 0, 20);
  // The rock spire.
  polygon(ctx, [-13, 0, -9, -17, -4, -31, 5, -32, 9, -18, 14, 0], STONE);
  polygon(ctx, [-13, 0, -9, -17, -4, -31, -1, -31, -4, -14, -5, 0], STONE_DARK);
  polygon(ctx, [5, -32, 9, -18, 14, 0, 9, 0, 6, -16], STONE_LIGHT);
  limb(ctx, -2, -22, 3, -12, 0.8, STONE_DARK);
  // Bones of earlier meals at the foot of it.
  limb(ctx, 15, -1.5, 21, -3, 1.6, BONE);
  circle(ctx, 21.4, -3.2, 1.4, BONE);
  circle(ctx, 14.6, -1.4, 1.4, BONE_DARK);
  // The nest.
  for (const [x1, y1, x2, y2, color] of [
    [-12, -31, 12, -34, WOOD_DARK],
    [-11, -34, 13, -31, WOOD],
    [-9, -29, 10, -36, WOOD_LIGHT],
    [-13, -33, 9, -29.5, WOOD],
  ] as const) {
    limb(ctx, x1, y1, x2, y2, 1.7, color);
  }
  // The lizard: folded wings, long beak, watching the field.
  const nod = Math.sin(pose.time * 1.3) * 0.8;
  polygon(ctx, [-9, -36, -3, -50, 1, -36], '#9c6238');
  ellipse(ctx, 0, -38, 7, 4.4, '#6f8f52');
  polygon(ctx, [-6, -37, 1, -49, 5, -37], '#c98d5a');
  limb(ctx, 5, -39.5, 9, -45 + nod, 3, '#6f8f52');
  ellipse(ctx, 9.6, -45.6 + nod, 3.4, 2.8, '#6f8f52');
  polygon(ctx, [10, -47.6 + nod, 21, -44.4 + nod, 10.4, -43.4 + nod], BONE_DARK);
  polygon(ctx, [8.4, -47.8 + nod, 3, -52 + nod, 10, -46.4 + nod], pose.palette.primary);
  circle(ctx, 10.8, -46.2 + nod, 0.8, '#1b120c');
  pennant(ctx, -16, -40, pose.palette, pose.time);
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
