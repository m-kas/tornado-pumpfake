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
 * Shown on the game-over card and used in `?kod=` share links.
 */
export function formatSeedCode(seed: number): string {
  return (seed >>> 0).toString(36).toUpperCase();
}

/** Parse a base36 seed code from `formatSeedCode` / `?kod=`. */
export function parseSeedCode(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^[0-9a-z]+$/i.test(trimmed)) return null;
  const n = Number.parseInt(trimmed, 36);
  return Number.isFinite(n) ? n >>> 0 : null;
}

/** Parse a decimal seed from `?seed=` (debug / legacy numeric links). */
export function parseSeedDecimal(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number.parseInt(trimmed, 10);
  return Number.isFinite(n) ? n >>> 0 : null;
}

/** Query string for sharing a run (`?kod=` matches the game-over card). */
export function shareSeedQuery(seed: number): string {
  return `kod=${formatSeedCode(seed)}`;
}

/**
 * Resolve the run seed from the URL.
 * Prefer `?kod=` (base36 card code); fall back to `?seed=` as a decimal integer.
 */
export function seedFromUrl(search = window.location.search): number {
  const params = new URLSearchParams(search);
  const kod = params.get('kod');
  if (kod !== null && kod !== '') {
    return parseSeedCode(kod) ?? ((Math.random() * 0xffffffff) >>> 0);
  }
  const seed = params.get('seed');
  if (seed !== null && seed !== '') {
    return parseSeedDecimal(seed) ?? ((Math.random() * 0xffffffff) >>> 0);
  }
  return (Math.random() * 0xffffffff) >>> 0;
}
