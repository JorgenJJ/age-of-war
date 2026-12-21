import { Rng } from '@/core/rng';
import type { BackgroundArt, Ctx, ViewInfo } from '@/render/art';
import { circle, ellipse, polygon } from '@/render/draw';

/**
 * Stone Age backdrop: a warm morning sky, a smoking volcano, mountain ridges,
 * wooded hills and a grassy plain.
 *
 * Depth is faked with parallax: each layer scrolls at a fraction of the
 * camera's speed. All shapes are generated once (with a fixed seed, so the
 * landscape is always the same) and merely translated each frame, and anything
 * outside the screen is skipped — this keeps the per-frame cost very low.
 */

/** Widest layer span we ever need: world width plus a generous screen width. */
const LAYER_SPAN = 3600;

interface Ridge {
  /** Flat [x, height, ...] list of ridge points, in layer space. */
  points: number[];
  color: string;
  parallax: number;
}

interface Scatter {
  x: number;
  size: number;
  kind: number;
}

function makeRidge(
  rng: Rng,
  options: { step: number; base: number; variance: number; color: string; parallax: number },
): Ridge {
  // A few layered sine waves give rolling, natural-looking silhouettes; a
  // little per-point jitter keeps them from looking mathematical.
  const waves = [1, 2.3, 5.1].map((frequency) => ({
    frequency: (frequency * Math.PI * 2) / (options.step * 14),
    phase: rng.range(0, Math.PI * 2),
    amplitude: options.variance / frequency,
  }));
  const points: number[] = [];
  for (let x = -200; x <= LAYER_SPAN; x += options.step) {
    let height = options.base;
    for (const wave of waves) height += Math.sin(x * wave.frequency + wave.phase) * wave.amplitude;
    height += rng.range(-0.25, 0.25) * options.variance;
    points.push(x + rng.range(-options.step * 0.25, options.step * 0.25), Math.max(4, height));
  }
  return { points, color: options.color, parallax: options.parallax };
}

function makeScatter(rng: Rng, count: number, kinds: number): Scatter[] {
  return Array.from({ length: count }, () => ({
    x: rng.range(-100, LAYER_SPAN),
    size: rng.range(0.7, 1.3),
    kind: rng.int(0, kinds - 1),
  })).sort((a, b) => a.x - b.x);
}

const rng = new Rng(20261221);
const FAR_MOUNTAINS = makeRidge(rng, {
  step: 60,
  base: 80,
  variance: 30,
  color: '#9fb0c4',
  parallax: 0.12,
});
const NEAR_MOUNTAINS = makeRidge(rng, {
  step: 45,
  base: 50,
  variance: 20,
  color: '#7f95a3',
  parallax: 0.25,
});
const HILLS = makeRidge(rng, { step: 60, base: 24, variance: 9, color: '#6f9a5a', parallax: 0.5 });
const TREES = makeScatter(rng, 70, 2);
const CLOUDS = makeScatter(rng, 9, 1).map((cloud, index) => ({
  ...cloud,
  y: 26 + ((index * 37) % 60),
}));
const GROUND_DETAILS = makeScatter(rng, 150, 4);

const TREE_PARALLAX = 0.5;
const VOLCANO_PARALLAX = 0.12;
const VOLCANO_X = 300;

export const stoneAgeBackground: BackgroundArt = {
  draw(ctx, view) {
    drawSky(ctx, view);
    drawVolcano(ctx, view);
    drawRidge(ctx, view, FAR_MOUNTAINS);
    drawRidge(ctx, view, NEAR_MOUNTAINS);
    drawRidge(ctx, view, HILLS);
    drawTrees(ctx, view);
    drawGround(ctx, view);
  },
};

function drawSky(ctx: Ctx, view: ViewInfo): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, view.groundY);
  gradient.addColorStop(0, '#5fa8d8');
  gradient.addColorStop(0.55, '#a9d4e6');
  gradient.addColorStop(1, '#f7e2b0');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, view.width, view.groundY + 1);

  // Sun with a soft halo; it drifts very slightly with the camera.
  const sunX = view.width * 0.84 - view.cameraX * 0.04;
  const sunY = view.groundY * 0.32;
  circle(ctx, sunX, sunY, 34, 'rgba(255, 244, 200, 0.25)');
  circle(ctx, sunX, sunY, 24, 'rgba(255, 244, 200, 0.35)');
  circle(ctx, sunX, sunY, 16, '#fff6cf');

  for (const cloud of CLOUDS) {
    const span = LAYER_SPAN * 0.4;
    const drift = (cloud.x * 0.4 + view.time * 4 - view.cameraX * 0.08) % span;
    const x = (drift < 0 ? drift + span : drift) - 120;
    if (x > view.width + 80) continue;
    const s = cloud.size * 16;
    ctx.globalAlpha = 0.8;
    ellipse(ctx, x, cloud.y, s * 2.1, s * 0.6, '#ffffff');
    ellipse(ctx, x - s * 0.7, cloud.y - s * 0.35, s * 0.9, s * 0.6, '#ffffff');
    ellipse(ctx, x + s * 0.5, cloud.y - s * 0.5, s * 1.1, s * 0.75, '#ffffff');
    ctx.globalAlpha = 1;
  }
}

function drawVolcano(ctx: Ctx, view: ViewInfo): void {
  const x = VOLCANO_X - view.cameraX * VOLCANO_PARALLAX;
  if (x < -260 || x > view.width + 260) return;
  const y = view.groundY;
  // Smoke plume: a few puffs rising and drifting, looping over time.
  for (let i = 0; i < 6; i++) {
    const t = (view.time * 0.06 + i / 6) % 1;
    const puffX = x + 6 + t * 70 + Math.sin(t * 8 + i) * 6;
    const puffY = y - 150 - t * 90;
    circle(ctx, puffX, puffY, 9 + t * 20, `rgba(120, 118, 125, ${0.5 * (1 - t)})`);
  }
  polygon(ctx, [x - 170, y, x - 28, y - 150, x + 28, y - 150, x + 190, y], '#8b93a8');
  polygon(
    ctx,
    [
      x - 28,
      y - 150,
      x + 28,
      y - 150,
      x + 60,
      y - 108,
      x + 20,
      y - 122,
      x - 6,
      y - 104,
      x - 30,
      y - 124,
      x - 52,
      y - 112,
    ],
    '#eef3f6',
  );
  polygon(ctx, [x + 28, y - 150, x + 190, y, x + 90, y, x + 40, y - 80], 'rgba(60, 66, 90, 0.25)');
  ellipse(ctx, x, y - 150, 28, 4.5, '#e7743a');
}

function drawRidge(ctx: Ctx, view: ViewInfo, ridge: Ridge): void {
  const offset = -view.cameraX * ridge.parallax;
  const points = ridge.points;
  ctx.fillStyle = ridge.color;
  ctx.beginPath();
  ctx.moveTo(-10, view.groundY + 1);
  let last = -10;
  for (let i = 0; i < points.length; i += 2) {
    const x = (points[i] ?? 0) + offset;
    if (x < -200) continue;
    ctx.lineTo(x, view.groundY - (points[i + 1] ?? 0));
    last = x;
    if (x > view.width + 200) break;
  }
  ctx.lineTo(last, view.groundY + 1);
  ctx.closePath();
  ctx.fill();
}

function drawTrees(ctx: Ctx, view: ViewInfo): void {
  const offset = -view.cameraX * TREE_PARALLAX;
  const y = view.groundY;
  for (const tree of TREES) {
    const x = tree.x + offset;
    if (x < -40) continue;
    if (x > view.width + 40) break;
    const h = 30 * tree.size;
    if (tree.kind === 0) {
      // Conifer.
      ctx.fillStyle = '#5a4630';
      ctx.fillRect(x - 1.5, y - h * 0.35, 3, h * 0.35);
      polygon(
        ctx,
        [x - h * 0.3, y - h * 0.25, x, y - h * 0.8, x + h * 0.3, y - h * 0.25],
        '#3f7046',
      );
      polygon(
        ctx,
        [x - h * 0.23, y - h * 0.55, x, y - h * 1.1, x + h * 0.23, y - h * 0.55],
        '#4b8251',
      );
    } else {
      // Broadleaf.
      ctx.fillStyle = '#5a4630';
      ctx.fillRect(x - 1.5, y - h * 0.5, 3, h * 0.5);
      circle(ctx, x, y - h * 0.7, h * 0.34, '#4f8a4a');
      circle(ctx, x - h * 0.22, y - h * 0.55, h * 0.24, '#447c44');
      circle(ctx, x + h * 0.2, y - h * 0.58, h * 0.22, '#5d9a52');
    }
  }
}

function drawGround(ctx: Ctx, view: ViewInfo): void {
  const y = view.groundY;
  const depth = view.height - y;
  // Grass band on top of packed earth.
  ctx.fillStyle = '#a9824f';
  ctx.fillRect(0, y, view.width, depth);
  ctx.fillStyle = '#8fb04f';
  ctx.fillRect(0, y - 2, view.width, 9);
  ctx.fillStyle = '#7a9a41';
  ctx.fillRect(0, y + 7, view.width, 2.5);
  ctx.fillStyle = 'rgba(70, 45, 20, 0.18)';
  ctx.fillRect(0, y + depth * 0.55, view.width, depth * 0.45);

  for (const detail of GROUND_DETAILS) {
    const x = detail.x - view.cameraX;
    if (x < -20) continue;
    if (x > view.width + 20) break;
    const s = detail.size;
    switch (detail.kind) {
      case 0: // Grass tuft.
        polygon(
          ctx,
          [
            x - 3 * s,
            y,
            x - 1.5 * s,
            y - 6 * s,
            x,
            y,
            x + 1.5 * s,
            y - 8 * s,
            x + 3 * s,
            y,
            x + 4.5 * s,
            y - 5 * s,
            x + 5 * s,
            y,
          ],
          '#6f9a3c',
        );
        break;
      case 1: // Pebble on the path.
        ellipse(ctx, x, y + 16 + s * 14, 3.4 * s, 2 * s, '#8f8b84');
        ellipse(ctx, x - 0.6 * s, y + 15.5 + s * 14, 1.6 * s, 0.9 * s, '#b9b5ab');
        break;
      case 2: // Darker patch of earth.
        ellipse(ctx, x, y + 14 + s * 18, 11 * s, 2.4 * s, 'rgba(90, 60, 30, 0.22)');
        break;
      default: // Small flower.
        ctx.fillStyle = '#6f9a3c';
        ctx.fillRect(x - 0.4, y - 5 * s, 0.9, 5 * s);
        circle(ctx, x, y - 5.5 * s, 1.5 * s, s > 1 ? '#f3e37a' : '#f2f2ea');
        break;
    }
  }
}
