import { describe, expect, it } from 'vitest';
import {
  createRng,
  formatSeedCode,
  parseSeedCode,
  parseSeedDecimal,
  shareSeedQuery,
} from './rng';
import { seedFromUrl } from './seedFromUrl';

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
  it('round-trips card codes through ?kod= for digit-only and letter codes', () => {
    for (const seed of [11, 36, 46_656, 1_000_000, 42, 1296]) {
      const code = formatSeedCode(seed);
      expect(parseSeedCode(code)).toBe(seed);
      expect(seedFromUrl(`?${shareSeedQuery(seed)}`)).toBe(seed);
      expect(seedFromUrl(`?kod=${code}`)).toBe(seed);
    }
    expect(formatSeedCode(11)).toBe('B');
    expect(formatSeedCode(36)).toBe('10');
    expect(formatSeedCode(46_656)).toBe('1000');
  });

  it('keeps ?seed= as decimal (debug / legacy)', () => {
    expect(parseSeedDecimal('11')).toBe(11);
    expect(parseSeedDecimal('10')).toBe(10);
    expect(seedFromUrl('?seed=11')).toBe(11);
    expect(seedFromUrl('?seed=36')).toBe(36);
    // Digit-looking base36 codes are NOT read from ?seed= as base36.
    expect(seedFromUrl('?seed=10')).toBe(10);
    expect(seedFromUrl('?seed=10')).not.toBe(36);
  });

  it('prefers ?kod= over ?seed= when both are present', () => {
    expect(seedFromUrl('?kod=10&seed=99')).toBe(36);
  });
});

describe('seedFromUrl', () => {
  it('reads ?seed= as decimal', () => {
    expect(seedFromUrl('?seed=42')).toBe(42);
    expect(seedFromUrl('?debug=1&seed=7')).toBe(7);
  });

  it('reads ?kod= as base36', () => {
    expect(seedFromUrl('?kod=B')).toBe(11);
    expect(seedFromUrl('?kod=10')).toBe(36);
  });
});
