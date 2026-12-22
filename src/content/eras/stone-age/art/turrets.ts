import { clamp, easeInOut, lerp } from '@/core/math';
import type { Ctx, ProjectileArt, TurretArt } from '@/render/art';
import { circle, limb, polygon } from '@/render/draw';
import {
  BONE,
  BONE_DARK,
  FUR,
  FUR_DARK,
  HAIR,
  ROPE,
  SKIN,
  SKIN_DARK,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from './palette';

/** An irregular rock, shared by the boulder projectile and the sling's ammunition. */
function drawBoulder(ctx: Ctx, radius: number): void {
  const r = radius;
  polygon(
    ctx,
    [
      -r,
      -0.2 * r,
      -0.5 * r,
      -0.9 * r,
      0.4 * r,
      -r,
      r,
      -0.3 * r,
      0.8 * r,
      0.7 * r,
      -0.1 * r,
      r,
      -0.8 * r,
      0.6 * r,
    ],
    STONE,
  );
  polygon(
    ctx,
    [-0.5 * r, -0.9 * r, 0.4 * r, -r, 0.2 * r, -0.3 * r, -0.6 * r, -0.3 * r],
    STONE_LIGHT,
  );
  polygon(ctx, [0.8 * r, 0.7 * r, -0.1 * r, r, -0.8 * r, 0.6 * r, 0, 0.4 * r], STONE_DARK);
}

/** A javelin centred on the origin, pointing towards +x. `weight` scales its thickness. */
function drawJavelin(ctx: Ctx, length: number, weight = 1): void {
  const half = length / 2;
  limb(ctx, -half, 0, half - 3, 0, 1.4 * weight, WOOD_DARK);
  polygon(
    ctx,
    [half - 4 * weight, -1.9 * weight, half + 2.5 * weight, 0, half - 4 * weight, 1.9 * weight],
    STONE_LIGHT,
  );
  limb(ctx, -half + 0.5, -1.6 * weight, -half + 3, 0, weight, BONE_DARK); // Fletching.
  limb(ctx, -half + 0.5, 1.6 * weight, -half + 3, 0, weight, BONE_DARK);
}

/**
 * Javelin post: a bent sapling strung like a giant bow on a forked stand.
 * The string snaps forward on a shot and is drawn back while reloading.
 */
export const javelinPostArt: TurretArt = (ctx, pose) => {
  const loaded = pose.reload > 0.55;
  const draw = pose.sinceShot < 0.12 ? 0 : easeInOut(clamp((pose.reload - 0.2) / 0.5, 0, 1));
  const stringX = lerp(1, -8.5, draw);

  // Stand.
  limb(ctx, -9, 0, -1, -13, 3.2, WOOD_DARK);
  limb(ctx, 8, 0, 0, -13, 3.2, WOOD);
  limb(ctx, -6, -4.5, 6, -4.5, 2, WOOD_DARK);

  ctx.save();
  ctx.translate(0, -15);
  ctx.rotate(-0.1); // Aim slightly upwards.

  // Bow stave.
  ctx.strokeStyle = WOOD_LIGHT;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1, -11.5);
  ctx.quadraticCurveTo(9.5 - draw * 2, 0, 1, 11.5);
  ctx.stroke();
  // String.
  ctx.strokeStyle = ROPE;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(1, -11.5);
  ctx.lineTo(stringX, 0);
  ctx.lineTo(1, 11.5);
  ctx.stroke();
  // Guide rail and the loaded javelin.
  limb(ctx, -9, 1.6, 9, 1.6, 2.2, WOOD_DARK);
  if (loaded) {
    ctx.save();
    ctx.translate(stringX + 9.5, -0.4);
    drawJavelin(ctx, 19);
    ctx.restore();
  }
  // Team-coloured tassels on the bow tips.
  polygon(ctx, [1, -11.5, -3.5, -10, -1, -7.5], pose.palette.primary);
  polygon(ctx, [1, 11.5, -3.5, 10.5, -0.5, 8], pose.palette.primary);
  ctx.restore();
};

/**
 * Boulder sling: a log lever on a trestle. A basket on the long end hurls a
 * boulder when the arm whips over; the arm is then cranked back down.
 */
export const boulderSlingArt: TurretArt = (ctx, pose) => {
  const REST = 0.55; // Arm angle while loaded (basket end down at the back).
  const FIRED = -1.0; // Arm angle right after release.
  let angle: number;
  if (pose.sinceShot < 0.14) angle = lerp(REST, FIRED, easeInOut(pose.sinceShot / 0.14));
  else angle = lerp(FIRED, REST, easeInOut(clamp((pose.reload - 0.1) / 0.6, 0, 1)));
  const loaded = pose.reload > 0.75 && pose.sinceShot >= 0.14;

  // Trestle.
  limb(ctx, -10, 0, -1, -15, 3.4, WOOD_DARK);
  limb(ctx, 10, 0, 1, -15, 3.4, WOOD);
  limb(ctx, -7, -4, 7, -4, 2.2, WOOD_DARK);
  // Ballast stones on the platform.
  circle(ctx, 8.5, -2.6, 2.6, STONE_DARK);

  ctx.save();
  ctx.translate(0, -16);
  ctx.rotate(angle);
  // Lever arm: long end to the back (-x), short weighted end to the front.
  limb(ctx, -17, 0, 8, 0, 2.8, WOOD_LIGHT);
  limb(ctx, -4, 0, 0.5, 0, 3.6, pose.palette.primary); // Team-coloured binding.
  // Counterweight.
  limb(ctx, 7, 0, 7, 4, 1, ROPE);
  ctx.save();
  ctx.translate(7, 6.5);
  drawBoulder(ctx, 3.6);
  ctx.restore();
  // Basket and ammunition.
  ctx.strokeStyle = ROPE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-17, -1.5, 4.2, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();
  if (loaded) {
    ctx.save();
    ctx.translate(-17, -2.2);
    drawBoulder(ctx, 3.8);
    ctx.restore();
  }
  ctx.restore();
  circle(ctx, 0, -16, 1.8, WOOD_DARK); // Pivot.
};

/**
 * The chief's tower: a great bow of two mammoth tusks on a log frame, hurling
 * heavy spears. Built into the base — bigger and paler than anything bought.
 */
export const chiefsTowerArt: TurretArt = (ctx, pose) => {
  const loaded = pose.reload > 0.5 && pose.sinceShot >= 0.12;
  const draw = pose.sinceShot < 0.12 ? 0 : easeInOut(clamp((pose.reload - 0.15) / 0.55, 0, 1));
  const stringX = lerp(2, -12, draw);

  // Frame.
  limb(ctx, -12, 0, -2, -16, 4, WOOD_DARK);
  limb(ctx, 12, 0, 2, -16, 4, WOOD);
  limb(ctx, -8, -5.5, 8, -5.5, 2.4, WOOD_DARK);

  ctx.save();
  ctx.translate(0, -19);
  ctx.rotate(-0.08);
  // The bow: two tusks, butt to butt.
  ctx.lineCap = 'round';
  for (const [width, color, inset] of [
    [4.4, BONE_DARK, 0],
    [2.6, BONE, 0.9],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(1, -17 + inset);
    ctx.quadraticCurveTo(14 - draw * 3 - inset, 0, 1, 17 - inset);
    ctx.stroke();
  }
  ctx.strokeStyle = ROPE;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(1, -17);
  ctx.lineTo(stringX, 0);
  ctx.lineTo(1, 17);
  ctx.stroke();
  // Rail, lashing in the side's colour, and the spear.
  limb(ctx, -14, 2.2, 12, 2.2, 3, WOOD_DARK);
  limb(ctx, 4.5, -3.4, 4.5, 3.4, 3.2, pose.palette.primary);
  if (loaded) {
    ctx.save();
    ctx.translate(stringX + 13.5, -0.6);
    drawJavelin(ctx, 27, 1.5);
    ctx.restore();
  }
  polygon(ctx, [1, -17, -5, -15, -1.5, -11.5], pose.palette.primary);
  polygon(ctx, [1, 17, -5, 15.5, -1, 12], pose.palette.primary);
  ctx.restore();
};

/**
 * The outpost's guard: a hunter on the tower platform who throws javelins as
 * fast as he can pick them up.
 */
export const outpostTowerArt: TurretArt = (ctx, pose) => {
  const thrown = pose.sinceShot < 0.16;
  // 0 = arm flung forward (just thrown), 1 = cocked back, ready.
  const cock = thrown ? 0 : easeInOut(clamp((pose.reload - 0.2) / 0.55, 0, 1));
  const handX = lerp(10.5, -6.5, cock);
  const handY = lerp(-13, -20.5, cock);
  const lean = lerp(0.16, -0.06, cock);

  // Spare javelins leaning against the breastwork.
  limb(ctx, -9, 0, -6.5, -17, 1.2, WOOD_DARK);
  limb(ctx, -11.5, 0, -10, -15, 1.2, WOOD_DARK);

  ctx.save();
  ctx.rotate(lean);
  // Legs and tunic.
  limb(ctx, -2, 0, -1.5, -7, 2.6, SKIN_DARK);
  limb(ctx, 2.5, 0, 1.5, -7, 2.6, SKIN);
  polygon(ctx, [-4.6, -5, -4, -15.5, 4, -16, 5, -5, 1, -3.4], FUR);
  polygon(ctx, [-4.6, -5, -4, -15.5, -1.4, -15.7, -1.6, -4.2], FUR_DARK);
  // Bracing arm, head, throwing arm.
  limb(ctx, 2, -14, 7, -9, 2.2, SKIN_DARK);
  circle(ctx, 0.6, -19.6, 4.2, SKIN);
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.arc(0.2, -20.2, 4.4, Math.PI * 0.85, Math.PI * 1.95);
  ctx.fill();
  limb(ctx, -3.4, -21, 4.6, -21, 1.5, pose.palette.primary);
  limb(ctx, 0.5, -14.5, handX, handY, 2.4, SKIN);
  if (!thrown && pose.reload > 0.45) {
    ctx.save();
    ctx.translate(handX + 4.5, handY - 0.4);
    ctx.rotate(-0.1 - lean);
    drawJavelin(ctx, 19);
    ctx.restore();
  }
  ctx.restore();

  // Breastwork: a few pointed stakes in front of him.
  for (let i = 0; i < 3; i++) {
    const x = 9 + i * 3.6;
    polygon(
      ctx,
      [x - 1.7, 0, x - 1.4, -7 - (i % 2) * 2, x + 0.4, -10.5 - (i % 2) * 2, x + 1.9, 0],
      i % 2 ? WOOD : WOOD_DARK,
    );
  }
};

// --- Projectiles -------------------------------------------------------------

export const thrownRockArt: ProjectileArt = (ctx, pose) => {
  ctx.save();
  ctx.rotate(pose.time * 9);
  circle(ctx, 0, 0, 2.7, STONE);
  circle(ctx, -0.8, -0.8, 1, STONE_LIGHT);
  ctx.restore();
};

export const javelinArt: ProjectileArt = (ctx, pose) => {
  ctx.save();
  ctx.rotate(pose.angle);
  drawJavelin(ctx, 19);
  ctx.restore();
};

export const heavyJavelinArt: ProjectileArt = (ctx, pose) => {
  ctx.save();
  ctx.rotate(pose.angle);
  drawJavelin(ctx, 27, 1.5);
  ctx.restore();
};

export const boulderArt: ProjectileArt = (ctx, pose) => {
  ctx.save();
  ctx.rotate(pose.time * 5);
  drawBoulder(ctx, 5);
  ctx.restore();
};
