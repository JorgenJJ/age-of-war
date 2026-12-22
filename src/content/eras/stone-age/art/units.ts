import { clamp, easeInOut, lerp } from '@/core/math';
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
    const sway = pose.moving ? Math.sin(pose.walk) * 1.2 : 0;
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

// --- Club hunter (spear hunter with the bone club) -----------------------------

/** A heavy thigh bone, gripped at `grip` and pointing along `angle` (radians, 0 = forwards). */
function drawBoneClub(ctx: Ctx, grip: Point, angle: number): void {
  ctx.save();
  ctx.translate(grip.x, grip.y);
  ctx.rotate(angle);
  limb(ctx, -4, 0, 17, 0, 3.4, BONE_DARK);
  limb(ctx, -3, -0.6, 16, -0.6, 2, BONE);
  // The knobbly joint at the business end, and a smaller one at the grip.
  circle(ctx, 19, -2.6, 3.7, BONE);
  circle(ctx, 19, 2.6, 3.7, BONE);
  circle(ctx, 20.5, 0, 3.2, BONE);
  circle(ctx, 18.2, 3.2, 1.6, BONE_DARK);
  circle(ctx, -5, -1.4, 2, BONE_DARK);
  circle(ctx, -5, 1.4, 2, BONE_DARK);
  limb(ctx, 2, -1.9, 2, 1.9, 1.3, ROPE); // Grip lashing.
  ctx.restore();
}

/** Angle of the club: resting on the shoulder, hauled back, then smashed down in front. */
function clubAngle(pose: UnitPose): number {
  const rest = -1.25;
  if (pose.attack <= 0) return rest + (pose.moving ? Math.sin(pose.walk) * 0.06 : 0);
  const swing = strikeCurve(pose.attack, pose.attackHitAt); // -0.4 (back) .. 1 (impact)
  return swing < 0 ? rest + swing * 1.7 : lerp(rest, 0.5, swing);
}

const clubKit: CavemanKit = {
  beard: true,
  hands(pose) {
    const swing = strikeCurve(pose.attack, pose.attackHitAt);
    const sway = pose.moving ? Math.sin(pose.walk) * 1.2 : 0;
    // The front hand carries the club up over the shoulder and brings it down.
    const front: Point =
      swing < 0
        ? { x: 5 + swing * 9, y: -24 + swing * 14 }
        : { x: 5 + swing * 6.5, y: -24 + swing * 6 };
    return {
      front: { x: front.x + sway, y: front.y },
      back: { x: -3 - sway, y: -18 + Math.max(0, swing) * 2 },
    };
  },
  drawHeld(ctx, hands, pose) {
    drawBoneClub(ctx, hands.front, clubAngle(pose));
  },
};

export const clubHunterArt: UnitArt = {
  strideLength: CAVEMAN_STRIDE_LENGTH,
  // The raised club reaches well above the head.
  bounds: { left: 30, right: 42, top: 62, bottom: 9 },
  draw: (ctx, pose) => drawCaveman(ctx, pose, clubKit),
};

// --- Rock thrower ------------------------------------------------------------

/** Where the throwing hand is during the attack: wind up behind the head, then hurl. */
function throwingHand(pose: UnitPose): Point {
  const rest: Point = { x: 6, y: -19 };
  if (pose.attack <= 0) {
    const sway = pose.moving ? Math.sin(pose.walk) * 2.5 : 0;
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

/** The rock in the throwing hand; it leaves at the moment of release. */
function drawHeldRock(ctx: Ctx, hand: Point, pose: UnitPose): void {
  const holding = pose.attack <= 0 || pose.attack < pose.attackHitAt;
  if (!holding) return;
  circle(ctx, hand.x + 0.8, hand.y - 1.6, 2.7, STONE);
  circle(ctx, hand.x + 0.1, hand.y - 2.3, 1, STONE_LIGHT);
}

const throwerKit: CavemanKit = {
  hair: '#5b3a1c',
  hands(pose) {
    const sway = pose.moving ? -Math.sin(pose.walk) * 3 : 0;
    return { front: throwingHand(pose), back: { x: -3.5 + sway, y: -17 } };
  },
  drawHeld(ctx, hands, pose) {
    // Pouch of spare rocks on the hip.
    ellipse(ctx, -4.5, -13.5, 3, 3.6, FUR_LIGHT);
    circle(ctx, -4.8, -16, 1.5, STONE);
    drawHeldRock(ctx, hands.front, pose);
  },
};

export const rockThrowerArt: UnitArt = {
  strideLength: CAVEMAN_STRIDE_LENGTH,
  draw: (ctx, pose) => drawCaveman(ctx, pose, throwerKit),
};

// --- Sack thrower (rock thrower with the sack of rocks) ------------------------

const sackKit: CavemanKit = {
  hair: '#5b3a1c',
  hands(pose) {
    // While throwing, the other hand reaches back into the sack for the next rock.
    const reach = pose.attack > 0 ? Math.sin(Math.min(1, pose.attack * 1.4) * Math.PI) : 0;
    const sway = pose.moving ? -Math.sin(pose.walk) * 3 * (1 - reach) : 0;
    return {
      front: throwingHand(pose),
      back: { x: -3.5 + sway - reach * 5, y: -17 - reach * 7 },
    };
  },
  drawBack(ctx) {
    // A bulging hide sack, tied at the top, with rocks peeking out.
    circle(ctx, -8.4, -30.6, 2, STONE_DARK);
    circle(ctx, -11.4, -29.6, 1.9, STONE);
    ellipse(ctx, -10.2, -21.5, 6.6, 8.6, FUR_LIGHT, 0.12);
    ellipse(ctx, -11.8, -19.5, 4.2, 6.4, '#b98652', 0.12);
    ellipse(ctx, -8.2, -15.5, 4.6, 3, FUR, 0.1);
    limb(ctx, -13.6, -28.4, -6.4, -29.6, 1.3, ROPE);
  },
  drawHeld(ctx, hands, pose) {
    // Carrying strap across the chest.
    limb(ctx, -4.6, -17.4, 4.2, -27.2, 1.5, ROPE);
    drawHeldRock(ctx, hands.front, pose);
  },
};

export const sackThrowerArt: UnitArt = {
  strideLength: CAVEMAN_STRIDE_LENGTH,
  bounds: { left: 34, right: 45, top: 56, bottom: 9 },
  draw: (ctx, pose) => drawCaveman(ctx, pose, sackKit),
};

// --- Lizard rider ---------------------------------------------------------------

const LIZARD = '#6f8f52';
const LIZARD_DARK = '#4c6a3a';
const LIZARD_LIGHT = '#a9bf78';
const MEMBRANE = '#c98d5a';
const MEMBRANE_DARK = '#9c6238';
/** The hide the equipped rider glides down on. */
const HIDE = '#d9c08c';
const HIDE_DARK = '#b3955f';

/**
 * One wing of the lizard, seen from the side: an arm from the shoulder to the
 * wrist and a long finger to the tip, with skin stretched back to the body.
 * `flap` is -1 (fully down) .. 1 (fully up).
 */
function lizardWing(ctx: Ctx, flap: number, far: boolean): void {
  const shoulder: Point = { x: 2, y: -15 };
  const wrist: Point = { x: 8 - flap * 2, y: -15 - flap * 13 };
  const tip: Point = { x: -9 - flap * 3, y: -15 - flap * 27 };
  const skin = far ? MEMBRANE_DARK : MEMBRANE;
  polygon(ctx, [shoulder.x, shoulder.y, wrist.x, wrist.y, tip.x, tip.y, -13, -11, -3, -11], skin);
  // Ribs of the wing.
  limb(ctx, wrist.x, wrist.y, -7, -11 - flap * 5, 0.7, far ? '#80502c' : MEMBRANE_DARK);
  limb(ctx, shoulder.x, shoulder.y, wrist.x, wrist.y, 2.2, far ? LIZARD_DARK : LIZARD);
  limb(ctx, wrist.x, wrist.y, tip.x, tip.y, 1.5, far ? LIZARD_DARK : LIZARD);
}

/** The flying lizard itself. Origin: just below its belly; the body is centred around y = -12. */
function drawLizard(ctx: Ctx, flap: number, palette: UnitPose['palette']): void {
  lizardWing(ctx, flap * 0.85 - 0.1, true);

  // Tail with a little rudder at the end.
  limb(ctx, -11, -12, -24, -9 + flap * 1.5, 2.4, LIZARD_DARK);
  polygon(ctx, [-24, -12 + flap * 1.5, -29, -9 + flap * 1.5, -24, -6 + flap * 1.5], MEMBRANE_DARK);
  // Trailing legs.
  limb(ctx, -6, -9, -12, -4, 1.8, LIZARD_DARK);
  limb(ctx, -3, -9, -9, -3.5, 1.8, LIZARD);
  // Body and pale belly.
  ellipse(ctx, -1, -12.5, 12.5, 5.6, LIZARD);
  ellipse(ctx, 0, -10.6, 10, 3, LIZARD_LIGHT);
  // Neck and head with a long beak and a crest.
  limb(ctx, 9, -13.5, 16, -19, 4, LIZARD);
  polygon(ctx, [14, -22, 18, -17.6, 32, -17, 18, -14.6], BONE_DARK);
  polygon(ctx, [14.6, -17.2, 30, -16.4, 17.5, -13.6], '#b8aa86');
  ellipse(ctx, 16.4, -19.2, 4.4, 3.6, LIZARD);
  polygon(ctx, [14.6, -22, 6.5, -27.5, 16.8, -20.2], palette.primary); // Crest in team colour.
  circle(ctx, 18, -19.8, 1, '#1b120c');
  circle(ctx, 18.3, -20.1, 0.35, '#fff6d8');
}

/** The rider on the lizard's back. `hide` adds the rolled-up gliding hide of the equipped variant. */
function drawLizardRider(ctx: Ctx, pose: UnitPose, hide: boolean): void {
  const hand = throwingHand(pose);
  ctx.save();
  ctx.translate(-3, -16);
  if (hide) {
    // The hide, bundled on the back with its cords hanging loose.
    ellipse(ctx, -5.4, -7.4, 3.6, 5.6, HIDE, 0.25);
    ellipse(ctx, -6.2, -6.4, 2, 4, HIDE_DARK, 0.25);
    limb(ctx, -6.6, -2.6, -8.6, 1.4, 0.8, ROPE);
    limb(ctx, -4.8, -2.2, -5.6, 2, 0.8, ROPE);
  }
  limb(ctx, 0, 0, 4.5, 4.6, 2.8, SKIN_DARK); // Leg gripping the lizard's flank.
  polygon(ctx, [-3.4, -10, 3.6, -10, 4, 0.6, -3.8, 0.6], FUR_LIGHT);
  polygon(ctx, [-3.4, -10, -1, -10, -2, 0.6, -3.8, 0.6], FUR);
  if (hide) limb(ctx, -3.6, -2, 3.8, -9, 1.1, ROPE); // Strap of the bundle.
  circle(ctx, -0.8, -13.8, 4.7, HAIR);
  circle(ctx, 0.8, -13.4, 4, SKIN);
  circle(ctx, 2.7, -14, 0.75, '#1b120c');
  limb(ctx, -3, -16.2, 4.2, -16.8, 1.7, pose.palette.primary); // Headband.
  // Throwing arm: the same motion as a rock thrower's, scaled to the smaller figure.
  const reach: Point = { x: 1 + (hand.x - 1.5) * 0.8, y: -9 + (hand.y + 26.5) * 0.8 };
  limb(ctx, 1, -9, reach.x, reach.y, 2.5, SKIN);
  drawHeldRock(ctx, reach, pose);
  ctx.restore();
}

function createLizardRiderArt(hide: boolean): UnitArt {
  return {
    strideLength: 40,
    cycleSeconds: 0.62,
    bounds: { left: 34, right: 38, top: 50, bottom: 22 },
    draw(ctx, pose) {
      const flap = Math.sin(pose.walk);
      const lift = -Math.cos(pose.walk) * 1.6; // The body rises on the downstroke.

      ctx.save();
      if (pose.death > 0) {
        // Shot down: tumble all the way to the ground and fade.
        const fall = easeInOut(clamp(pose.death * 1.25, 0, 1));
        ctx.translate(-fall * 8, fall * fall * pose.altitude);
        ctx.rotate(fall * 1.9);
        ctx.globalAlpha *= 1 - clamp((pose.death - 0.6) / 0.4, 0, 1);
      } else ctx.translate(0, lift);

      const wings = pose.death > 0 ? 0.9 : flap;
      drawLizard(ctx, wings, pose.palette);
      // The equipped rider has already jumped when the lizard goes down.
      if (!(hide && pose.death > 0)) drawLizardRider(ctx, pose, hide);
      // Saddle strap, then the near wing in front of everything.
      limb(ctx, -4, -17.4, -2.5, -7.6, 1.6, pose.palette.dark);
      lizardWing(ctx, wings, false);
      ctx.restore();
    },
  };
}

export const lizardRiderArt = createLizardRiderArt(false);
export const hideWingRiderArt = createLizardRiderArt(true);

// --- Grounded rider (what the equipped lizard rider becomes) -------------------

const groundedKit: CavemanKit = {
  hair: HAIR,
  hands(pose) {
    if (pose.altitude > 0) {
      // Gliding down: both hands up, holding the cords of the hide.
      return { front: { x: 6, y: -37 }, back: { x: -4, y: -37 } };
    }
    const sway = pose.moving ? -Math.sin(pose.walk) * 3 : 0;
    return { front: throwingHand(pose), back: { x: -3.5 + sway, y: -17 } };
  },
  drawBack(ctx, pose) {
    if (pose.altitude > 0) {
      // The hide, spread out overhead and billowing.
      const sway = Math.sin(pose.time * 7) * 1.5;
      ctx.fillStyle = HIDE;
      ctx.beginPath();
      ctx.moveTo(-17, -45);
      ctx.quadraticCurveTo(1 + sway, -62, 19, -45);
      ctx.quadraticCurveTo(1, -50, -17, -45);
      ctx.fill();
      ctx.fillStyle = HIDE_DARK;
      ctx.beginPath();
      ctx.moveTo(-17, -45);
      ctx.quadraticCurveTo(-8 + sway, -57, 1 + sway * 0.5, -58.5);
      ctx.quadraticCurveTo(-7, -50, -17, -45);
      ctx.fill();
      limb(ctx, -17, -45, -4, -37, 0.8, ROPE);
      limb(ctx, 19, -45, 6, -37, 0.8, ROPE);
      return;
    }
    // On the ground the hide hangs down the back as a short cape.
    polygon(ctx, [-3.6, -28, -8.6, -24, -9.6, -13, -4.4, -14.5], HIDE);
    polygon(ctx, [-6.6, -25.6, -8.6, -24, -9.6, -13, -7.4, -13.6], HIDE_DARK);
  },
  drawHeld(ctx, hands, pose) {
    if (pose.altitude > 0) return;
    drawHeldRock(ctx, hands.front, pose);
  },
};

export const groundedRiderArt: UnitArt = {
  strideLength: CAVEMAN_STRIDE_LENGTH,
  bounds: { left: 30, right: 45, top: 68, bottom: 9 },
  draw: (ctx, pose) => drawCaveman(ctx, pose, groundedKit),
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
  draw: (ctx, pose) => drawMammothRider(ctx, pose, false),
};

/** The equipped variant: the same beast behind plates of lashed-together wood. */
export const armouredMammothArt: UnitArt = {
  strideLength: 31,
  draw: (ctx, pose) => drawMammothRider(ctx, pose, true),
};

/** A row of upright planks, lashed together with two ropes. */
function plankArmour(ctx: Ctx, left: number, top: number, count: number, height: number): void {
  const width = 5.2;
  for (let i = 0; i < count; i++) {
    const x = left + i * width;
    const drop = Math.abs(i - (count - 1) / 2) * -1.1; // Shorter towards the ends.
    polygon(
      ctx,
      [
        x,
        top - drop * 0.4,
        x + width - 0.7,
        top - drop * 0.4,
        x + width - 0.7,
        top + height + drop,
        x,
        top + height + drop,
      ],
      i % 2 ? WOOD : WOOD_LIGHT,
    );
    ctx.fillStyle = WOOD_DARK;
    ctx.fillRect(x + width - 1.4, top - drop * 0.4, 0.7, height + drop * 1.4);
  }
  limb(ctx, left - 0.6, top + 3.5, left + count * width, top + 3.5, 1.2, ROPE);
  limb(ctx, left - 0.6, top + height - 6, left + count * width, top + height - 6, 1.2, ROPE);
}

function drawMammothRider(ctx: Ctx, pose: UnitPose, armour: boolean): void {
  groundShadow(ctx, 0, 30, 0.25 * (1 - pose.death));

  withDeathAnimation(ctx, pose, () => {
    const walking = pose.moving;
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

    if (armour) {
      // Wooden plates hung over the flanks, either side of the saddle blanket.
      plankArmour(ctx, -25, -41, 2, 19);
      plankArmour(ctx, 7.6, -45, 2, 22);
      // A fringe of planks below the blanket.
      plankArmour(ctx, -13.6, -31, 4, 11);
    }

    // Head group: swings up for the windup and down for the strike.
    ctx.save();
    ctx.translate(16, -38);
    ctx.rotate(-strike * 0.32);
    ellipse(ctx, 1, 3, 4.5, 7, FUR_DARK); // Ear.
    ellipse(ctx, 7.5, 2, 9, 11, FUR);
    ellipse(ctx, 6.5, -7.5, 7.5, 5.5, FUR); // Domed forehead.
    limb(ctx, 2, -11.5, 9, -12.5, 2, FUR_LIGHT);
    if (armour) {
      // A brow plate strapped across the forehead.
      polygon(ctx, [0.5, -12.4, 12.6, -11.4, 14.4, -4.6, 3.6, -3.4], WOOD_LIGHT);
      polygon(ctx, [6.4, -11.9, 8.2, -11.8, 9.6, -4, 7.8, -3.8], WOOD_DARK);
      polygon(ctx, [0.5, -12.4, 2.4, -12.2, 5.2, -3.6, 3.6, -3.4], WOOD);
      limb(ctx, 1.6, -8.6, 13.6, -7.4, 1.1, ROPE);
    }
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
