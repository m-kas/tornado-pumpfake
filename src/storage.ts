/** Versioned localStorage helpers. Private Safari / quota failures → defaults. */

import { canonicalPlayerId } from './data/roster';
import type { GameModeId } from './logic/modes';
import type { RivalryStat } from './logic/runStats';

export const STORAGE_VERSION = 1;
export const STORAGE_PREFIX = `tpf.v${STORAGE_VERSION}.`;

export const DEFAULT_PLAYER_ID = 'default';

export type PlayerRecord = {
  highScore: number;
  bestLevel: number;
  gamesPlayed: number;
  vs: Record<string, RivalryStat>;
};

export type RecordsByMode = Record<string, Record<string, PlayerRecord>>;

const RECORDS_KEY = `${STORAGE_PREFIX}rekordy`;
const SELECTED_KEY = `${STORAGE_PREFIX}zawodnik`;

function emptyRivalry(): RivalryStat {
  return { points: 0, blocks: 0, turnovers: 0 };
}

function emptyRecord(): PlayerRecord {
  return { highScore: 0, bestLevel: 0, gamesPlayed: 0, vs: {} };
}

function sanitizeVs(value: unknown): Record<string, RivalryStat> {
  if (!value || typeof value !== 'object') return {};
  const out: Record<string, RivalryStat> = {};
  for (const [id, raw] of Object.entries(value as Record<string, Partial<RivalryStat>>)) {
    if (!raw || typeof raw !== 'object') continue;
    out[id] = {
      points: Math.max(0, Math.floor(raw.points ?? 0)),
      blocks: Math.max(0, Math.floor(raw.blocks ?? 0)),
      turnovers: Math.max(0, Math.floor(raw.turnovers ?? 0)),
    };
  }
  return out;
}

function normalizeRecord(value: unknown): PlayerRecord | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<PlayerRecord>;
  if (typeof v.highScore !== 'number' || typeof v.bestLevel !== 'number') return null;
  return {
    highScore: Math.max(0, Math.floor(v.highScore)),
    bestLevel: Math.max(0, Math.floor(v.bestLevel)),
    gamesPlayed: typeof v.gamesPlayed === 'number' ? Math.max(0, Math.floor(v.gamesPlayed)) : 0,
    vs: sanitizeVs(v.vs),
  };
}

export function mergeRivalry(
  base: Record<string, RivalryStat>,
  extra: Record<string, RivalryStat> | undefined,
): Record<string, RivalryStat> {
  const out: Record<string, RivalryStat> = {};
  for (const [id, stat] of Object.entries(base)) out[id] = { ...stat };
  if (!extra) return out;
  for (const [id, stat] of Object.entries(extra)) {
    const prev = out[id] ?? emptyRivalry();
    out[id] = {
      points: prev.points + stat.points,
      blocks: prev.blocks + stat.blocks,
      turnovers: prev.turnovers + stat.turnovers,
    };
  }
  return out;
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function addRivalry(vs: Record<string, RivalryStat>, id: string, stat: RivalryStat): void {
  const prev = vs[id] ?? emptyRivalry();
  vs[id] = {
    points: prev.points + stat.points,
    blocks: prev.blocks + stat.blocks,
    turnovers: prev.turnovers + stat.turnovers,
  };
}

/** Point rivalry rows at the current id. Stats for the same person add. */
function canonicalizeVs(vs: Record<string, RivalryStat>): {
  vs: Record<string, RivalryStat>;
  changed: boolean;
} {
  const out: Record<string, RivalryStat> = {};
  let changed = false;
  for (const [id, stat] of Object.entries(vs)) {
    const canon = canonicalPlayerId(id);
    if (canon !== id || out[canon]) changed = true;
    addRivalry(out, canon, stat);
  }
  return { vs: out, changed };
}

function mergePlayerRecords(a: PlayerRecord, b: PlayerRecord): PlayerRecord {
  return {
    highScore: Math.max(a.highScore, b.highScore),
    bestLevel: Math.max(a.bestLevel, b.bestLevel),
    gamesPlayed: a.gamesPlayed + b.gamesPlayed,
    vs: mergeRivalry(a.vs, b.vs),
  };
}

/**
 * Fold a renamed player into the current id.
 * The higher score and level stay. Games and rivalry add. The old key is dropped.
 */
function applyPlayerIdAliases(records: RecordsByMode): { records: RecordsByMode; changed: boolean } {
  let changed = false;
  const out: RecordsByMode = {};
  for (const [modeId, players] of Object.entries(records)) {
    out[modeId] = {};
    for (const [playerId, rec] of Object.entries(players)) {
      const canon = canonicalPlayerId(playerId);
      const vs = canonicalizeVs(rec.vs);
      if (canon !== playerId || vs.changed) changed = true;
      const next: PlayerRecord = { ...rec, vs: vs.vs };
      const existing = out[modeId][canon];
      if (existing) {
        changed = true;
        out[modeId][canon] = mergePlayerRecords(existing, next);
      } else {
        out[modeId][canon] = next;
      }
    }
  }
  return { records: out, changed };
}

function parseRecords(raw: string): RecordsByMode | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: RecordsByMode = {};
    for (const [modeId, players] of Object.entries(parsed as RecordsByMode)) {
      if (!players || typeof players !== 'object') continue;
      out[modeId] = {};
      for (const [playerId, rec] of Object.entries(players)) {
        const normalized = normalizeRecord(rec);
        if (normalized) out[modeId][playerId] = normalized;
      }
    }
    return out;
  } catch {
    return null;
  }
}

export function loadRecords(): RecordsByMode {
  const raw = readRaw(RECORDS_KEY);
  if (!raw) return {};
  const parsed = parseRecords(raw);
  if (!parsed) return {};
  const migrated = applyPlayerIdAliases(parsed);
  if (migrated.changed) saveRecords(migrated.records);
  return migrated.records;
}

export function saveRecords(records: RecordsByMode): boolean {
  try {
    return writeRaw(RECORDS_KEY, JSON.stringify(records));
  } catch {
    return false;
  }
}

export function getPlayerRecord(modeId: GameModeId | string, playerId = DEFAULT_PLAYER_ID): PlayerRecord {
  const all = loadRecords();
  return all[modeId]?.[canonicalPlayerId(playerId)] ?? emptyRecord();
}

export type RecordUpdate = {
  previous: PlayerRecord;
  next: PlayerRecord;
  isNewHighScore: boolean;
  isNewBestLevel: boolean;
};

/** Persist score/level, count the game, and fold this run's rivalry into the player. */
export function updatePlayerRecord(
  modeId: GameModeId | string,
  playerId: string,
  score: number,
  level: number,
  rivalry?: Record<string, RivalryStat>,
): RecordUpdate {
  const all = loadRecords();
  const id = canonicalPlayerId(playerId);
  const previous = all[modeId]?.[id] ?? emptyRecord();
  const next: PlayerRecord = {
    highScore: Math.max(previous.highScore, Math.max(0, Math.floor(score))),
    bestLevel: Math.max(previous.bestLevel, Math.max(0, Math.floor(level))),
    gamesPlayed: previous.gamesPlayed + 1,
    vs: mergeRivalry(previous.vs, rivalry ? canonicalizeVs(rivalry).vs : undefined),
  };
  const isNewHighScore = next.highScore > previous.highScore;
  const isNewBestLevel = next.bestLevel > previous.bestLevel;
  if (!all[modeId]) all[modeId] = {};
  all[modeId][id] = next;
  saveRecords(all);
  return { previous, next, isNewHighScore, isNewBestLevel };
}

/** Highest stored score in this mode, including players no longer on the roster. */
export function getDeviceHighScore(modeId: GameModeId | string): number {
  const players = loadRecords()[modeId] ?? {};
  let best = 0;
  for (const rec of Object.values(players)) {
    best = Math.max(best, rec.highScore);
  }
  return best;
}

/** Remembered id, followed through a rename, or the first roster id when that player was removed. */
export function resolveSelectedPlayerId(stored: string | null, rosterIds: readonly string[]): string {
  const id = stored ? canonicalPlayerId(stored) : null;
  if (id && rosterIds.includes(id)) return id;
  return rosterIds[0] ?? DEFAULT_PLAYER_ID;
}

export function loadSelectedPlayerId(rosterIds: readonly string[]): string {
  const stored = readRaw(SELECTED_KEY);
  const resolved = resolveSelectedPlayerId(stored, rosterIds);
  if (stored && stored !== resolved && canonicalPlayerId(stored) === resolved) {
    saveSelectedPlayerId(resolved);
  }
  return resolved;
}

export function saveSelectedPlayerId(playerId: string): boolean {
  return writeRaw(SELECTED_KEY, canonicalPlayerId(playerId));
}

/** Mid-run check: would this score beat the stored high score? */
export function wouldBeatHighScore(
  modeId: GameModeId | string,
  playerId: string,
  score: number,
): boolean {
  return score > getPlayerRecord(modeId, playerId).highScore;
}
