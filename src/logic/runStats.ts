import { methodKey, type ScoringMethod } from './possessionLog';
import type { ShotKind } from './shot';

export { methodKey } from './possessionLog';

export type RunStats = {
  shots: number;
  makes: number;
  misses: number;
  swishes: number;
  blocks: number;
  ankleBreakers: number;
  turnovers: number;
  clockExpiries: number;
  longestStreak: number;
  levelReached: number;
  /** Elapsed game-clock ms for the run (approx). */
  playTimeMs: number;
  /** Counts of scoring methods that produced points. */
  methods: Partial<Record<string, number>>;
  seed: number;
};

export function createRunStats(seed: number): RunStats {
  return {
    shots: 0,
    makes: 0,
    misses: 0,
    swishes: 0,
    blocks: 0,
    ankleBreakers: 0,
    turnovers: 0,
    clockExpiries: 0,
    longestStreak: 0,
    levelReached: 1,
    playTimeMs: 0,
    methods: {},
    seed,
  };
}

export function recordShot(
  stats: RunStats,
  input: {
    made: boolean;
    kind?: ShotKind;
    blocked?: boolean;
    ankleBreaker?: boolean;
    streak: number;
    method?: ScoringMethod;
  },
): void {
  stats.shots += 1;
  if (input.blocked) {
    stats.blocks += 1;
    stats.misses += 1;
    return;
  }
  if (input.made) {
    stats.makes += 1;
    if (input.kind === 'swish') stats.swishes += 1;
    if (input.ankleBreaker) stats.ankleBreakers += 1;
    stats.longestStreak = Math.max(stats.longestStreak, input.streak);
    if (input.method) {
      const key = methodKey(input.method);
      stats.methods[key] = (stats.methods[key] ?? 0) + 1;
    }
  } else {
    stats.misses += 1;
  }
}

export function recordTurnover(stats: RunStats): void {
  stats.turnovers += 1;
}

export function recordClockExpiry(stats: RunStats): void {
  stats.clockExpiries += 1;
}

export function setLevelReached(stats: RunStats, level: number): void {
  stats.levelReached = Math.max(stats.levelReached, level);
}

export function addPlayTime(stats: RunStats, deltaMs: number): void {
  if (deltaMs > 0) stats.playTimeMs += deltaMs;
}

/**
 * Field-goal style accuracy for the game-over card.
 * Turnovers and clock expiries count as failed attempts so a run lost only
 * to turnovers does not show 100%.
 */
export function shotAccuracy(stats: RunStats): number {
  const attempts = stats.shots + stats.turnovers + stats.clockExpiries;
  if (attempts <= 0) return 0;
  return stats.makes / attempts;
}

/** Favourite scoring method label for the game-over card. */
export function favouritePlay(stats: RunStats): string | null {
  let best: string | null = null;
  let bestCount = 0;
  for (const [key, count] of Object.entries(stats.methods)) {
    if ((count ?? 0) > bestCount) {
      bestCount = count ?? 0;
      best = key;
    }
  }
  if (!best || bestCount <= 0) return null;
  return formatMethodLabel(best);
}

function formatMethodLabel(key: string): string {
  const map: Record<string, string> = {
    'fake+shoot': 'Fake + rzut',
    'fake+drive': 'Fake + drive',
    'crossover+shoot': 'Crossover + rzut',
    'crossover+drive': 'Crossover + drive',
    'combo+shoot': 'Fake + cross + rzut',
    'combo+drive': 'Fake + cross + drive',
    'none+shoot': 'Rzut z miejsca',
    'none+drive': 'Drive',
  };
  return map[key] ?? key;
}
