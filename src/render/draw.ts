import type { Ctx } from './art';

/**
 * Small drawing primitives used by the procedural art. They only exist to keep
 * the art files short and readable; anything they do can also be done directly
 * with the Canvas API.
 */

/** A thick line with round ends — limbs, sticks, ropes. */
export function limb(
  ctx: Ctx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** A limb with one joint (knee/elbow), drawn through the given middle point. */
export function jointedLimb(
  ctx: Ctx,
  points: readonly [number, number, number, number, number, number],
  width: number,
  color: string,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  ctx.lineTo(points[2], points[3]);
  ctx.lineTo(points[4], points[5]);
  ctx.stroke();
}

export function circle(ctx: Ctx, x: number, y: number, radius: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function ellipse(
  ctx: Ctx,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  color: string,
  rotation = 0,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, rotation, 0, Math.PI * 2);
  ctx.fill();
}

/** A filled polygon from a flat list of coordinates: [x0, y0, x1, y1, ...]. */
export function polygon(ctx: Ctx, coords: readonly number[], color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(coords[0] ?? 0, coords[1] ?? 0);
  for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i] ?? 0, coords[i + 1] ?? 0);
  ctx.closePath();
  ctx.fill();
}

/** A soft elliptical ground shadow under a character or object. */
export function groundShadow(ctx: Ctx, x: number, radiusX: number, alpha = 0.22): void {
  ctx.fillStyle = `rgba(30, 20, 10, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, 1, radiusX, radiusX * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}
