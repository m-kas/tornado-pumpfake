import { describe, expect, it } from 'vitest';
import { createRng, formatSeedCode, parseSeedCode, seedFromUrl } from './rng';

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

describe('seed codes', () => {
  it('round-trips alphanumeric codes used on the card and in ?seed=', () => {
    expect(formatSeedCode(11)).toBe('B');
    expect(parseSeedCode('B')).toBe(11);
    expect(formatSeedCode(1_000_000)).toBe('LFLS');
    expect(parseSeedCode('LFLS')).toBe(1_000_000);
  });

  it('keeps pure-decimal ?seed= links as decimal', () => {
    expect(parseSeedCode('11')).toBe(11);
    expect(seedFromUrl('?seed=11')).toBe(11);
  });
});

describe('seedFromUrl', () => {
  it('reads ?seed=', () => {
    expect(seedFromUrl('?seed=42')).toBe(42);
    expect(seedFromUrl('?debug=1&seed=7')).toBe(7);
    expect(seedFromUrl('?seed=B')).toBe(11);
  });
});
