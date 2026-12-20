/** Versioned localStorage helpers. Private Safari / quota failures → defaults. */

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
/** Sound on/off — Etap 7 (`tpf.v1.dzwiek`). Default unmuted. */
export const SOUND_KEY = `${STORAGE_PREFIX}dzwiek`;
/** Music on/off — Etap 7b (`tpf.v1.muzyka`). Default on. */
export const MUSIC_KEY = `${STORAGE_PREFIX}muzyka`;
/** One-shot 8e migration: speaker-off also muted music. */
export const SOUND_SPLIT_MIGRATION_KEY = `${STORAGE_PREFIX}dzwiekSplit8e`;
/** Tutorial “Jak grać” seen — Etap 8c (`tpf.v1.samouczek`). Default unseen. */
export const TUTORIAL_KEY = `${STORAGE_PREFIX}samouczek`;
/** Coach mode unlocked by five logo taps — Etap 9 (`tpf.v1.trener`). */
export const COACH_UNLOCK_KEY = `${STORAGE_PREFIX}trener`;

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

export function loadRecords(): RecordsByMode {
  const raw = readRaw(RECORDS_KEY);
  if (!raw) return {};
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
    return {};
  }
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
  return all[modeId]?.[playerId] ?? emptyRecord();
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
  const previous = all[modeId]?.[playerId] ?? emptyRecord();
  const next: PlayerRecord = {
    highScore: Math.max(previous.highScore, Math.max(0, Math.floor(score))),
    bestLevel: Math.max(previous.bestLevel, Math.max(0, Math.floor(level))),
    gamesPlayed: previous.gamesPlayed + 1,
    vs: mergeRivalry(previous.vs, rivalry),
  };
  const isNewHighScore = next.highScore > previous.highScore;
  const isNewBestLevel = next.bestLevel > previous.bestLevel;
  if (!all[modeId]) all[modeId] = {};
  all[modeId][playerId] = next;
  saveRecords(all);
  return { previous, next, isNewHighScore, isNewBestLevel };
}

/** Highest stored score in this mode, including players no longer on the roster. */
export function getDeviceHighScore(modeId: GameModeId | string): number {
  return summarizeDeviceMode(modeId).highScore;
}

export type DeviceModeSummary = {
  highScore: number;
  holderId: string | null;
  bestLevel: number;
  gamesPlayed: number;
};

/** Aggregate device records for LED / menu copy. */
export function summarizeDeviceMode(modeId: GameModeId | string): DeviceModeSummary {
  const players = loadRecords()[modeId] ?? {};
  let highScore = 0;
  let holderId: string | null = null;
  let bestLevel = 0;
  let gamesPlayed = 0;
  for (const [id, rec] of Object.entries(players)) {
    gamesPlayed += rec.gamesPlayed;
    if (rec.bestLevel > bestLevel) bestLevel = rec.bestLevel;
    if (rec.highScore > highScore) {
      highScore = rec.highScore;
      holderId = id;
    }
  }
  return { highScore, holderId, bestLevel, gamesPlayed };
}

/** Remembered id, or the first roster id when the saved player was removed. */
export function resolveSelectedPlayerId(stored: string | null, rosterIds: readonly string[]): string {
  if (stored && rosterIds.includes(stored)) return stored;
  return rosterIds[0] ?? DEFAULT_PLAYER_ID;
}

export function loadSelectedPlayerId(rosterIds: readonly string[]): string {
  return resolveSelectedPlayerId(readRaw(SELECTED_KEY), rosterIds);
}

export function saveSelectedPlayerId(playerId: string): boolean {
  return writeRaw(SELECTED_KEY, playerId);
}

/** `true` when the player muted sound (and vibrate). Default unmuted. */
export function loadSoundMuted(): boolean {
  const raw = readRaw(SOUND_KEY);
  if (raw === null) return false;
  return raw === '0' || raw === 'off' || raw === 'false';
}

/** Persist mute: stored value `1` = sound on, `0` = muted. */
export function saveSoundMuted(muted: boolean): boolean {
  return writeRaw(SOUND_KEY, muted ? '0' : '1');
}

/** `true` when the player muted music only. Default music on. */
export function loadMusicMuted(): boolean {
  const raw = readRaw(MUSIC_KEY);
  if (raw === null) return false;
  return raw === '0' || raw === 'off' || raw === 'false';
}

/** Persist music mute: `1` = music on, `0` = muted. */
export function saveMusicMuted(muted: boolean): boolean {
  return writeRaw(MUSIC_KEY, muted ? '0' : '1');
}

/**
 * Etap 8e: if the speaker was muted before independent toggles, mute music too.
 * Runs once; later speaker toggles leave music alone.
 */
export function migrateSpeakerMuteToMusic(): void {
  if (readRaw(SOUND_SPLIT_MIGRATION_KEY) === '1') return;
  if (loadSoundMuted()) saveMusicMuted(true);
  writeRaw(SOUND_SPLIT_MIGRATION_KEY, '1');
}

/** Mid-run check: would this score beat the stored high score? */
export function wouldBeatHighScore(
  modeId: GameModeId | string,
  playerId: string,
  score: number,
): boolean {
  return score > getPlayerRecord(modeId, playerId).highScore;
}

/** `true` after the player finished both tutorial boards once. */
export function loadTutorialSeen(): boolean {
  const raw = readRaw(TUTORIAL_KEY);
  if (raw === null) return false;
  return raw === '1' || raw === 'on' || raw === 'true';
}

/** Persist tutorial completion: `1` = seen. */
export function saveTutorialSeen(seen: boolean): boolean {
  return writeRaw(TUTORIAL_KEY, seen ? '1' : '0');
}

/** `true` after five logo taps (or when CONFIG shows the button from the start). */
export function loadCoachUnlocked(): boolean {
  const raw = readRaw(COACH_UNLOCK_KEY);
  if (raw === null) return false;
  return raw === '1' || raw === 'on' || raw === 'true';
}

/** Persist coach unlock: `1` = TRENER stays in the menu. */
export function saveCoachUnlocked(unlocked: boolean): boolean {
  return writeRaw(COACH_UNLOCK_KEY, unlocked ? '1' : '0');
}

/** Star TRENER POKONANY: coach-mode best level reached the star gate. */
export function playerHasCoachStar(playerId: string, starFromLevel: number): boolean {
  return getPlayerRecord('coach', playerId).bestLevel >= starFromLevel;
}
