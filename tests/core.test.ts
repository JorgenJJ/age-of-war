import { describe, expect, it, vi } from 'vitest';
import { createContentDb } from '@/content/ContentDb';
import { stoneAgePack } from '@/content/eras/stone-age';
import { EventBus } from '@/core/EventBus';
import { Registry } from '@/core/Registry';
import { Rng } from '@/core/rng';

describe('Registry', () => {
  it('rejects duplicate ids and names unknown ids', () => {
    const registry = new Registry<number>('thing');
    registry.register('a', 1);
    expect(() => registry.register('a', 2)).toThrow(/Duplicate thing id "a"/);
    expect(() => registry.get('b')).toThrow(/Unknown thing id "b"/);
    expect(registry.find('b')).toBeUndefined();
  });
});

describe('EventBus', () => {
  it('delivers events until unsubscribed', () => {
    const bus = new EventBus<{ ping: number }>();
    const listener = vi.fn();
    const unsubscribe = bus.on('ping', listener);
    bus.emit('ping', 1);
    unsubscribe();
    bus.emit('ping', 2);
    expect(listener).toHaveBeenCalledExactlyOnceWith(1);
  });
});

describe('Rng', () => {
  it('is deterministic for a given seed', () => {
    const a = new Rng(7);
    const b = new Rng(7);
    const sequenceA = Array.from({ length: 5 }, () => a.next());
    const sequenceB = Array.from({ length: 5 }, () => b.next());
    expect(sequenceA).toEqual(sequenceB);
    expect(sequenceA.every((n) => n >= 0 && n < 1)).toBe(true);
  });

  it('never picks zero-weight entries', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 100; i++) {
      expect(
        rng.weighted([
          { item: 'never', weight: 0 },
          { item: 'always', weight: 1 },
        ]),
      ).toBe('always');
    }
  });
});

describe('content validation', () => {
  it('accepts the shipped content', () => {
    expect(() => createContentDb([stoneAgePack])).not.toThrow();
  });

  it('reports dangling references', () => {
    const broken = {
      ...stoneAgePack,
      eras: [{ ...stoneAgePack.eras![0]!, buildings: ['does-not-exist'] }],
    };
    expect(() => createContentDb([broken])).toThrow(/Unknown building id "does-not-exist"/);
  });
});
