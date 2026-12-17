import { describe, expect, it } from 'vitest';
import { createRng, seedFromUrl } from './rng';

describe('createRng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    const seqA = [a.next(), a.next(), a.next(), a.int(0, 10), a.chance(0.5)];
    const seqB = [b.next(), b.next(), b.next(), b.int(0, 10), b.chance(0.5)];
    expect(seqA).toEqual(seqB);
  });

  it('diverges for different seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect([a.next(), a.next()]).not.toEqual([b.next(), b.next()]);
  });
});

describe('seedFromUrl', () => {
  it('reads ?seed=', () => {
    expect(seedFromUrl('?seed=42')).toBe(42);
    expect(seedFromUrl('?debug=1&seed=7')).toBe(7);
  });
});
