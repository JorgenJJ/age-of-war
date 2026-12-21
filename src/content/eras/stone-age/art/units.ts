import { lerp } from '@/core/math';
import type { Ctx, UnitArt, UnitPose } from '@/render/art';
import { circle, ellipse, groundShadow, limb, polygon } from '@/render/draw';
import type { CavemanKit, Point } from './caveman';
import { CAVEMAN_STRIDE_LENGTH, drawCaveman, strikeCurve, withDeathAnimation } from './caveman';
import {
  BONE,
  BONE_DARK,
  FUR,
  FUR_DARK,
  FUR_LIGHT,
  SKIN,
  SKIN_DARK,
  STONE,
  STONE_LIGHT,
  WOOD_DARK,
} from './palette';

/** A stone-tipped spear from `tail` towards `tip`. */
function drawSpear(ctx: Ctx, tail: Point, tip: Point): void {
  limb(ctx, tail.x, tail.y, tip.x, tip.y, 1.5, WOOD_DARK);
  const angle = Math.atan2(tip.y - tail.y, tip.x - tail.x);
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(angle);
  polygon(ctx, [-1.5, -2.1, 6, 0, -1.5, 2.1], STONE_LIGHT);
  limb(ctx, -2.6, -1.4, -2.6, 1.4, 1.2, BONE_DARK); // Lashing.
  ctx.restore();
}

// --- Spear hunter ------------------------------------------------------------

const spearKit: CavemanKit = {
  beard: true,
  hands(pose) {
    const thrust = strikeCurve(pose.attack, pose.attackHitAt) * 9;
    const sway = pose.state === 'walk' ? Math.sin(pose.walk) * 1.2 : 0;
    return {
      front: { x: 7 + thrust + sway, y: -20.5 },
      back: { x: -2.5 + thrust * 0.8 + sway, y: -18.5 },
    };
  },
  drawHeld(ctx, hands) {
    const dx = hands.front.x - hands.back.x;
    const dy = hands.front.y - hands.back.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    drawSpear(
      ctx,
      { x: hands.back.x - ux * 9, y: hands.back.y - uy * 9 },
      { x: hands.front.x + ux * 15, y: hands.front.y + uy * 15 },
    );
  },
};

export const spearHunterArt: UnitArt = {
  strideLength: CAVEMAN_STRIDE_LENGTH,
  draw: (ctx, pose) => drawCaveman(ctx, pose, spearKit),
};

// --- Rock thrower ------------------------------------------------------------

/** Where the throwing hand is during the attack: wind up behind the head, then hurl. */
function throwingHand(pose: UnitPose): Point {
  const rest: Point = { x: 6, y: -19 };
  if (pose.attack <= 0) {
    const sway = pose.state === 'walk' ? Math.sin(pose.walk) * 2.5 : 0;
    return { x: rest.x + sway, y: rest.y };
  }
  const back: Point = { x: -7.5, y: -33 };
  const release: Point = { x: 9.5, y: -30 };
  const hitAt = pose.attackHitAt;
  if (pose.attack < hitAt * 0.7) {
    const t = pose.attack / (hitAt * 0.7);
    return { x: lerp(rest.x, back.x, t), y: lerp(rest.y, back.y, t) };
  }
  if (pose.attack < hitAt) {
    const t = (pose.attack - hitAt * 0.7) / (hitAt * 0.3);
    return { x: lerp(back.x, release.x, t), y: lerp(back.y, release.y, t) };
  }
  const t = (pose.attack - hitAt) / (1 - hitAt);
  return { x: lerp(release.x, rest.x, t), y: lerp(release.y, rest.y + 3, t) };
}

const throwerKit: CavemanKit = {
  hair: '#5b3a1c',
  hands(pose) {
    const sway = pose.state === 'walk' ? -Math.sin(pose.walk) * 3 : 0;
    return { front: throwingHand(pose), back: { x: -3.5 + sway, y: -17 } };
  },
  drawHeld(ctx, hands, pose) {
    // Pouch of spare rocks on the hip.
    ellipse(ctx, -4.5, -13.5, 3, 3.6, FUR_LIGHT);
    circle(ctx, -4.8, -16, 1.5, STONE);
    // The rock leaves the hand at the moment of release.
    const holding = pose.attack <= 0 || pose.attack < pose.attackHitAt;
    if (holding) {
      circle(ctx, hands.front.x + 0.8, hands.front.y - 1.6, 2.7, STONE);
      circle(ctx, hands.front.x + 0.1, hands.front.y - 2.3, 1, STONE_LIGHT);
    }
  },
};

export const rockThrowerArt: UnitArt = {
  strideLength: CAVEMAN_STRIDE_LENGTH,
  draw: (ctx, pose) => drawCaveman(ctx, pose, throwerKit),
};

// --- Mammoth rider -----------------------------------------------------------

function mammothLeg(ctx: Ctx, x: number, swing: number, lift: number, color: string): void {
  const footX = x + swing * 5;
  const footY = -Math.max(0, lift) * 3;
  limb(ctx, x, -24, footX, footY - 4, 8.5, color);
  // Flat foot with toenails.
  ctx.fillStyle = color;
  ctx.fillRect(footX - 4.6, footY - 5, 9.2, 5);
  ctx.fillStyle = BONE_DARK;
  ctx.fillRect(footX + 1.4, footY - 2, 1.4, 2);
  ctx.fillRect(footX + 3.2, footY - 2, 1.4, 2);
}

export const mammothRiderArt: UnitArt = {
  strideLength: 31,
  draw: drawMammothRider,
};

function drawMammothRider(ctx: Ctx, pose: UnitPose): void {
  groundShadow(ctx, 0, 30, 0.25 * (1 - pose.death));

  withDeathAnimation(ctx, pose, () => {
    const walking = pose.state === 'walk';
    const phase = pose.walk;
    const swing = walking ? Math.sin(phase) : 0;
    const lift = walking ? Math.cos(phase) : 0;
    const bob = walking ? Math.sin(phase * 2) * 0.9 : Math.sin(pose.time * 1.6) * 0.5;
    const strike = strikeCurve(pose.attack, pose.attackHitAt);

    ctx.save();
    ctx.translate(Math.max(0, strike) * 5, 0); // Lunge forward with the blow.

    // Far-side legs.
    mammothLeg(ctx, -13, -swing, -lift, FUR_DARK);
    mammothLeg(ctx, 14, swing, lift, FUR_DARK);

    ctx.save();
    ctx.translate(0, bob);

    // Tail.
    limb(ctx, -24, -38, -29, -26, 2, FUR_DARK);
    circle(ctx, -29, -25, 1.8, FUR_DARK);

    // Body with a shoulder hump and a shaggy belly.
    ellipse(ctx, -3, -31, 24, 15.5, FUR);
    ellipse(ctx, 8, -40, 13, 10, FUR);
    ctx.fillStyle = FUR_DARK;
    ctx.beginPath();
    ctx.moveTo(-22, -24);
    for (let i = 0; i <= 8; i++) {
      const x = -22 + i * 5;
      ctx.lineTo(x + 2.5, -13.5 - (i % 2) * 1.5);
      ctx.lineTo(x + 5, -21);
    }
    ctx.closePath();
    ctx.fill();
    // Fur highlights.
    limb(ctx, -14, -43, -6, -45.5, 1.6, FUR_LIGHT);
    limb(ctx, -18, -36, -12, -39, 1.6, FUR_LIGHT);

    // Saddle blanket in team colour.
    polygon(ctx, [-13, -46.5, 5, -49, 7, -33, -12, -31], pose.palette.primary);
    polygon(ctx, [-12.3, -34, 6.6, -36, 7, -33, -12, -31], pose.palette.light);
    polygon(ctx, [-13, -46.5, -10.5, -46.8, -9.6, -31.3, -12, -31], pose.palette.dark);

    // Head group: swings up for the windup and down for the strike.
    ctx.save();
    ctx.translate(16, -38);
    ctx.rotate(-strike * 0.32);
    ellipse(ctx, 1, 3, 4.5, 7, FUR_DARK); // Ear.
    ellipse(ctx, 7.5, 2, 9, 11, FUR);
    ellipse(ctx, 6.5, -7.5, 7.5, 5.5, FUR); // Domed forehead.
    limb(ctx, 2, -11.5, 9, -12.5, 2, FUR_LIGHT);
    // Trunk.
    ctx.strokeStyle = FUR;
    ctx.lineWidth = 5.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(13, 5);
    ctx.quadraticCurveTo(18, 14, 15, 24);
    ctx.quadraticCurveTo(14, 29, 19, 29);
    ctx.stroke();
    // Tusks: far one darker, near one bright.
    for (const [offset, color, width] of [
      [-1.5, BONE_DARK, 2.6],
      [1.2, BONE, 3.2],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(9, 9 + offset);
      ctx.quadraticCurveTo(15, 22 + offset, 26, 14 + offset);
      ctx.quadraticCurveTo(29, 11 + offset, 28.5, 6 + offset);
      ctx.stroke();
    }
    circle(ctx, 10.5, -1.5, 1.2, '#1b120c'); // Eye.
    ctx.restore();

    // Rider.
    const riderLean = strike * 0.12;
    ctx.save();
    ctx.translate(-3, -47);
    ctx.rotate(riderLean);
    limb(ctx, 0, 1, 4.5, 8.5, 3, SKIN); // Leg over the blanket.
    polygon(ctx, [-3.6, -9.5, 3.8, -9.5, 4.2, 2, -4, 2], FUR_LIGHT);
    polygon(ctx, [-3.6, -9.5, -1, -9.5, -2, 2, -4, 2], FUR);
    circle(ctx, -0.6, -13.6, 4.9, '#3a2416'); // Hair.
    circle(ctx, 0.9, -13.2, 4.1, SKIN);
    circle(ctx, 2.9, -13.8, 0.75, '#1b120c');
    limb(ctx, -3, -16, 4.4, -16.6, 1.7, pose.palette.primary); // Headband.
    // Raised spear.
    const hand: Point = { x: 5.5 + strike * 3, y: -6.5 };
    limb(ctx, 1.4, -8, hand.x, hand.y, 2.6, SKIN_DARK);
    drawSpear(ctx, { x: hand.x - 9, y: hand.y + 5 }, { x: hand.x + 15, y: hand.y - 8.5 });
    ctx.restore();

    ctx.restore(); // bob

    // Near-side legs.
    mammothLeg(ctx, -17, swing, lift, FUR);
    mammothLeg(ctx, 10, -swing, -lift, FUR);
    ctx.restore(); // lunge
  });
}
