/**
 * Seeded pseudo random number generator (mulberry32).
 *
 * All randomness inside the simulation goes through an `Rng` instance instead of
 * `Math.random()`. The same seed therefore always produces the same match, which
 * keeps tests stable and leaves the door open for replays and lockstep
 * multiplayer.
 */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Uniform float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Uniform integer in [min, max] (both inclusive). */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** True with the given probability (0..1). */
  chance(probability: number): boolean {
    return this.next() < probability;
  }

  /** Picks a uniformly random element. Throws on an empty list. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Rng.pick called with an empty list.');
    return items[Math.floor(this.next() * items.length)] as T;
  }

  /**
   * Picks an element with probability proportional to its weight.
   * Entries with a weight <= 0 are never picked. Returns `undefined` when no
   * entry has a positive weight.
   */
  weighted<T>(entries: readonly { item: T; weight: number }[]): T | undefined {
    let total = 0;
    for (const entry of entries) total += Math.max(0, entry.weight);
    if (total <= 0) return undefined;
    let roll = this.next() * total;
    for (const entry of entries) {
      const weight = Math.max(0, entry.weight);
      if (roll < weight) return entry.item;
      roll -= weight;
    }
    return entries[entries.length - 1]?.item;
  }
}
