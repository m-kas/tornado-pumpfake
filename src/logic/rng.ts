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

/** Parse ?seed= from the URL; missing/invalid → random 32-bit seed. */
export function seedFromUrl(search = window.location.search): number {
  const raw = new URLSearchParams(search).get('seed');
  if (raw === null || raw === '') {
    return (Math.random() * 0xffffffff) >>> 0;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) {
    return (Math.random() * 0xffffffff) >>> 0;
  }
  return parsed >>> 0;
}
