/** Seeded RNG (mulberry32). All gameplay rolls go through this. */

export type Rng = {
  readonly seed: number;
  next(): number;
  /** Inclusive integer range. */
  int(min: number, max: number): number;
  chance(probability: number): boolean;
};

export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    seed,
    next,
    int(min: number, max: number): number {
      return min + Math.floor(next() * (max - min + 1));
    },
    chance(probability: number): boolean {
      return next() < probability;
    },
  };
}

/**
 * Short shareable seed code (base36 digits + letters).
 * Same string is used in `?seed=` and on the game-over card.
 */
export function formatSeedCode(seed: number): string {
  return (seed >>> 0).toString(36).toUpperCase();
}

/** Parse a seed code from `formatSeedCode` (or plain decimal for older links). */
export function parseSeedCode(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Pure decimal stays decimal so old `?seed=11` links keep working.
  if (/^\d+$/.test(trimmed)) {
    const n = Number.parseInt(trimmed, 10);
    return Number.isFinite(n) ? n >>> 0 : null;
  }
  if (!/^[0-9a-z]+$/i.test(trimmed)) return null;
  const n = Number.parseInt(trimmed, 36);
  return Number.isFinite(n) ? n >>> 0 : null;
}

/** Parse ?seed= from the URL; missing/invalid → random 32-bit seed. */
export function seedFromUrl(search = window.location.search): number {
  const raw = new URLSearchParams(search).get('seed');
  if (raw === null || raw === '') {
    return (Math.random() * 0xffffffff) >>> 0;
  }
  return parseSeedCode(raw) ?? ((Math.random() * 0xffffffff) >>> 0);
}
