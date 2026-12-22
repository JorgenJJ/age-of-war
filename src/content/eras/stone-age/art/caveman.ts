import { clamp, easeInOut, lerp } from '@/core/math';
import type { Ctx, UnitPose } from '@/render/art';
import { circle, groundShadow, jointedLimb, limb, polygon } from '@/render/draw';
import { FUR, FUR_DARK, HAIR, SKIN, SKIN_DARK } from './palette';

/**
 * A reusable, animated cave-dweller figure. Stone Age infantry are all this
 * same body with a different "kit": where the hands are and what they hold.
 *
 * Proportions (world units, feet at y = 0): hips at -15, shoulders at -27,
 * head centre at -32.5 — about 38 tall including hair.
 */

export interface Point {
  x: number;
  y: number;
}

export interface CavemanKit {
  /** Hair/beard colour, for a little variety between unit types. */
  hair?: string;
  /** Whether the figure has a beard. */
  beard?: boolean;
  /** Hand positions for the current pose, relative to the figure's origin. */
  hands(pose: UnitPose): { front: Point; back: Point };
  /** Draws whatever is carried, *behind* the front arm. */
  drawHeld?(ctx: Ctx, hands: { front: Point; back: Point }, pose: UnitPose): void;
  /** Draws whatever is worn on the back, behind the body (a sack, a cape). Moves with the torso. */
  drawBack?(ctx: Ctx, pose: UnitPose): void;
}

/** Distance covered by one full walk cycle of this figure (see `UnitArt.strideLength`). */
export const CAVEMAN_STRIDE_LENGTH = 26;

const HIP: Point = { x: 0, y: -15 };
const SHOULDER: Point = { x: 1.5, y: -26.5 };

/**
 * Applies the shared death animation (topple backwards and fade) around a
 * drawing callback. Use it for every unit so deaths look consistent.
 */
export function withDeathAnimation(ctx: Ctx, pose: UnitPose, draw: () => void): void {
  if (pose.death <= 0) {
    draw();
    return;
  }
  const fall = easeInOut(clamp(pose.death * 1.6, 0, 1));
  ctx.save();
  ctx.globalAlpha *= 1 - clamp((pose.death - 0.45) / 0.55, 0, 1);
  ctx.rotate((-Math.PI / 2) * fall);
  draw();
  ctx.restore();
}

/** A standard attack curve: pull back until `hitAt`, snap forward, recover. Returns -1..1. */
export function strikeCurve(attack: number, hitAt: number): number {
  if (attack <= 0) return 0;
  const windupEnd = hitAt * 0.75;
  if (attack < windupEnd) return -easeInOut(attack / windupEnd) * 0.4;
  if (attack < hitAt) return lerp(-0.4, 1, (attack - windupEnd) / (hitAt - windupEnd));
  return 1 - easeInOut((attack - hitAt) / (1 - hitAt));
}

export function drawCaveman(ctx: Ctx, pose: UnitPose, kit: CavemanKit): void {
  // Airborne figures get their shadow from the renderer, down on the ground.
  if (pose.altitude <= 0) groundShadow(ctx, 0, 9, 0.22 * (1 - pose.death));

  withDeathAnimation(ctx, pose, () => {
    const walking = pose.moving;
    const phase = pose.walk;
    const swing = walking ? Math.sin(phase) : 0;
    const lift = walking ? Math.cos(phase) : 0;
    const bob = walking ? -Math.abs(Math.sin(phase)) * 1.3 : Math.sin(pose.time * 2.2) * 0.4;
    // A braced, wide stance when fighting; a relaxed one when waiting.
    const stance = walking ? 0 : pose.state === 'attack' ? 5.5 : 3;

    const frontFoot: Point = { x: swing * 6.5 + stance, y: -Math.max(0, lift) * 2.6 };
    const backFoot: Point = { x: -swing * 6.5 - stance, y: -Math.max(0, -lift) * 2.6 };
    const hands = kit.hands(pose);

    // --- Far-side limbs (darker, drawn first) ---
    leg(ctx, backFoot, bob, SKIN_DARK);
    arm(ctx, hands.back, bob, SKIN_DARK);

    ctx.save();
    ctx.translate(0, bob);
    kit.drawBack?.(ctx, pose);

    // --- Torso: bare skin with a one-shoulder fur tunic and a team-coloured belt ---
    polygon(ctx, [-4.2, -28, 5.2, -28, 5.4, -14, -4.8, -14], SKIN);
    polygon(
      ctx,
      [-4.6, -28.5, 1.2, -28.5, 5.6, -21, 5.8, -11.5, 3, -9.5, 0.5, -12, -2, -9.5, -5.2, -12],
      FUR,
    );
    polygon(ctx, [-4.6, -28.5, -1.5, -28.5, -3.2, -12, -5.2, -12], FUR_DARK);
    polygon(ctx, [-5.2, -17.6, 5.9, -17.6, 5.9, -15, -5.2, -15], pose.palette.primary);

    // --- Head ---
    const head: Point = { x: 2.6, y: -32.5 };
    const hair = kit.hair ?? HAIR;
    circle(ctx, head.x - 1.6, head.y - 1.2, 5.9, hair); // Shaggy hair behind the face.
    circle(ctx, head.x - 3.4, head.y + 2.6, 3.2, hair);
    circle(ctx, head.x, head.y, 5, SKIN);
    if (kit.beard) {
      polygon(
        ctx,
        [
          head.x - 1,
          head.y + 2,
          head.x + 5,
          head.y + 1.6,
          head.x + 3.2,
          head.y + 7.5,
          head.x,
          head.y + 5.6,
        ],
        hair,
      );
    }
    circle(ctx, head.x + 2.5, head.y - 0.6, 0.85, '#1b120c'); // Eye.
    limb(ctx, head.x + 1, head.y - 2.6, head.x + 4.2, head.y - 2.1, 0.9, hair); // Brow.
    // Headband in team colour.
    limb(ctx, head.x - 4.6, head.y - 3.2, head.x + 4.2, head.y - 4, 1.9, pose.palette.primary);
    limb(ctx, head.x - 4.6, head.y - 3.2, head.x - 7.4, head.y - 1.2, 1.3, pose.palette.light);
    ctx.restore();

    // --- Near-side limbs ---
    leg(ctx, frontFoot, bob, SKIN);
    kit.drawHeld?.(ctx, withBob(hands, bob), pose);
    arm(ctx, hands.front, bob, SKIN);
  });
}

function withBob(hands: { front: Point; back: Point }, bob: number) {
  return {
    front: { x: hands.front.x, y: hands.front.y + bob },
    back: { x: hands.back.x, y: hands.back.y + bob },
  };
}

function leg(ctx: Ctx, foot: Point, bob: number, color: string): void {
  const hipY = HIP.y + bob;
  const kneeX = (HIP.x + foot.x) / 2 + 1.8;
  const kneeY = (hipY + foot.y) / 2;
  jointedLimb(ctx, [HIP.x, hipY, kneeX, kneeY, foot.x, foot.y - 1.4], 3.4, color);
  limb(ctx, foot.x, foot.y - 1.2, foot.x + 2.6, foot.y - 1.2, 2.4, color); // Foot.
}

function arm(ctx: Ctx, hand: Point, bob: number, color: string): void {
  const shoulderY = SHOULDER.y + bob;
  const handY = hand.y + bob;
  // Bend the elbow downwards/backwards a little for a natural look.
  const elbowX = (SHOULDER.x + hand.x) / 2 - 1.5;
  const elbowY = (shoulderY + handY) / 2 + 2.2;
  jointedLimb(ctx, [SHOULDER.x, shoulderY, elbowX, elbowY, hand.x, handY], 2.9, color);
  circle(ctx, hand.x, handY, 1.7, color);
}
