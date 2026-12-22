import type { World } from '@/sim/world';
import { BASE_ROW } from '@/sim/world';
import type { Ctx } from './art';
import { rowDepth } from './layout';

interface Particle {
  x: number;
  /** Height above the ground. */
  h: number;
  /** Depth row offset of the spot on the ground (see `rowDepth`). */
  depth: number;
  vx: number;
  vh: number;
  gravity: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  h: number;
  depth: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

/** Hard cap so a huge battle can never turn into a particle slideshow. */
const MAX_PARTICLES = 160;

/**
 * Short-lived, purely cosmetic visuals: impact dust, stone chips and floating
 * reward numbers.
 *
 * This is a textbook consumer of simulation events: it listens to what happens
 * in the world and decorates it, and the simulation has no idea it exists.
 * Sound effects could be added the same way.
 */
export class Effects {
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];

  /** Starts listening to a match. Returns a function that stops listening. */
  attach(world: World): () => void {
    const unsubscribe = [
      world.events.on('damaged', ({ target, x, height }) => {
        const depth = rowDepth(target.kind === 'unit' ? target.row : BASE_ROW);
        if (target.kind !== 'unit') {
          this.burst(x, height, depth, 4, ['#8f8b84', '#b9b5ab', '#66625c'], 46);
        } else this.burst(x, height, depth, 2, ['#fff3c4', '#f7d98a'], 30);
      }),
      world.events.on('outpostDestroyed', ({ outpost }) => {
        // The wall comes down across the whole lane.
        for (let row = 0; row < 4; row++) {
          this.burst(
            outpost.x,
            14,
            rowDepth(row - 0.5),
            7,
            ['#8f8b84', '#b9b5ab', '#66625c', '#8f5f31'],
            80,
          );
        }
      }),
      world.events.on('unitDied', ({ unit, killer, gold }) => {
        const depth = rowDepth(unit.row);
        this.burst(unit.x, 4, depth, 6, ['#d6be96', '#c4a87a'], 34);
        if (killer === 'player') {
          this.texts.push({
            x: unit.x,
            depth,
            h: unit.def.height + 12,
            text: `+${gold}`,
            color: '#ffd84a',
            life: 0,
            maxLife: 1.1,
          });
        }
      }),
      world.events.on('projectileLanded', ({ projectile, hit }) => {
        const depth = rowDepth(projectile.toRow);
        if (projectile.def.splashRadius !== undefined) {
          this.burst(projectile.toX, 2, depth, 9, ['#d6be96', '#a9824f', '#8f8b84'], 70);
        } else if (!hit) {
          this.burst(projectile.toX, 1, depth, 2, ['#d6be96'], 24);
        }
      }),
    ];
    return () => unsubscribe.forEach((off) => off());
  }

  clear(): void {
    this.particles = [];
    this.texts = [];
  }

  update(dt: number): void {
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.h += p.vh * dt;
      p.vh -= p.gravity * dt;
      if (p.h < 0) {
        p.h = 0;
        p.vh = 0;
        p.vx *= 0.8;
      }
    }
    for (const t of this.texts) {
      t.life += dt;
      t.h += 22 * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    this.texts = this.texts.filter((t) => t.life < t.maxLife);
  }

  /** Draws in world space (camera transform applied). */
  draw(ctx: Ctx, groundY: number): void {
    for (const p of this.particles) {
      ctx.globalAlpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, groundY + p.depth - p.h - p.size / 2, p.size, p.size);
    }

    if (this.texts.length > 0) {
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(40, 24, 8, 0.85)';
      for (const t of this.texts) {
        ctx.globalAlpha = Math.min(1, (1 - t.life / t.maxLife) * 2.5);
        ctx.strokeText(t.text, t.x, groundY + t.depth - t.h);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, groundY + t.depth - t.h);
      }
    }
    ctx.globalAlpha = 1;
  }

  private burst(
    x: number,
    h: number,
    depth: number,
    count: number,
    colors: readonly string[],
    speed: number,
  ): void {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      // Cosmetic randomness may use Math.random(): it never feeds back into the simulation.
      const angle = Math.random() * Math.PI;
      const velocity = speed * (0.4 + Math.random() * 0.6);
      this.particles.push({
        x,
        h,
        depth,
        vx: Math.cos(angle) * velocity,
        vh: Math.sin(angle) * velocity,
        gravity: 160,
        size: 1.6 + Math.random() * 2,
        color: colors[Math.floor(Math.random() * colors.length)] ?? '#ffffff',
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
      });
    }
  }
}
