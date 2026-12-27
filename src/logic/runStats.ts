import { methodKey, type ScoringMethod } from './possessionLog';
import { formatSeedCode } from './rng';
import type { ShotKind } from './shot';

export { methodKey } from './possessionLog';

export type RivalryStat = {
  points: number;
  blocks: number;
  turnovers: number;
};

export type ActionNote = {
  at: number;
  action: string;
  /** How long SHOOT was held, when the action is a release. */
  holdMs?: number;
};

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
  /** Points, blocks and turnovers against each defender id this run. */
  vs: Record<string, RivalryStat>;
  /** Action journal with game-clock timestamps (debug report). */
  actions: ActionNote[];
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
    vs: {},
    actions: [],
    seed,
  };
}

export function noteAction(stats: RunStats, at: number, action: string, holdMs?: number): void {
  const note: ActionNote = { at, action };
  if (holdMs !== undefined) note.holdMs = Math.max(0, Math.round(holdMs));
  stats.actions.push(note);
}

export function addRivalry(
  stats: RunStats,
  defenderId: string | null,
  delta: Partial<RivalryStat>,
): void {
  if (!defenderId) return;
  const prev = stats.vs[defenderId] ?? { points: 0, blocks: 0, turnovers: 0 };
  stats.vs[defenderId] = {
    points: prev.points + (delta.points ?? 0),
    blocks: prev.blocks + (delta.blocks ?? 0),
    turnovers: prev.turnovers + (delta.turnovers ?? 0),
  };
}

/**
 * One locker-room line from rivalry totals.
 * Blocks win over points when both exist.
 */
export function rivalryFact(
  vs: Record<string, RivalryStat>,
  labelOf: (id: string) => string,
): string | null {
  let blockId: string | null = null;
  let blockN = 0;
  let pointId: string | null = null;
  let pointN = 0;
  const ids = Object.keys(vs).sort();
  for (const id of ids) {
    const stat = vs[id];
    if (!stat) continue;
    if (stat.blocks > blockN) {
      blockN = stat.blocks;
      blockId = id;
    }
    if (stat.points > pointN) {
      pointN = stat.points;
      pointId = id;
    }
  }
  if (blockId && blockN > 0) return `Najczęściej blokował cię:\n${labelOf(blockId)}`;
  if (pointId && pointN > 0) return `Najwięcej punktów na:\n${labelOf(pointId)}`;
  return null;
}

/**
 * Result-card line. This game's rivalry comes first. Career totals are used
 * only when this game has none, and then they carry an explicit label.
 */
export function rivalryCardLine(
  runVs: Record<string, RivalryStat>,
  careerVs: Record<string, RivalryStat>,
  labelOf: (id: string) => string,
): string | null {
  const run = rivalryFact(runVs, labelOf);
  if (run) return run;
  const career = rivalryFact(careerVs, labelOf);
  if (!career) return null;
  const [head, ...rest] = career.split('\n');
  const sentence = head.charAt(0).toLowerCase() + head.slice(1);
  return [`Od początku ${sentence}`, ...rest].join('\n');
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

/** Clipboard payload for ?debug=1 on the result card. Seed and the action log appear once. */
export function buildDebugReport(input: {
  seed: number;
  level: number;
  score: number;
  stats: RunStats;
  playerId: string;
  modeId: string;
  version: string;
  defenders: readonly string[];
  endAt: number;
  log: string;
  rulesVersion: string;
}): string {
  const stats: Omit<RunStats, 'seed'> & { seed?: number } = { ...input.stats };
  delete stats.seed;
  return JSON.stringify({
    kod: formatSeedCode(input.seed),
    seed: input.seed,
    playerId: input.playerId,
    modeId: input.modeId,
    version: input.version,
    level: input.level,
    score: input.score,
    defenders: [...input.defenders],
    endAt: input.endAt,
    log: input.log,
    rulesVersion: input.rulesVersion,
    stats,
  });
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
