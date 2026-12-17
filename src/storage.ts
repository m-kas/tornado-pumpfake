/** Versioned localStorage helpers. Private Safari / quota failures → defaults. */

import type { GameModeId } from './logic/modes';

export const STORAGE_VERSION = 1;
export const STORAGE_PREFIX = `tpf.v${STORAGE_VERSION}.`;

export const DEFAULT_PLAYER_ID = 'default';

export type PlayerRecord = {
  highScore: number;
  bestLevel: number;
};

export type RecordsByMode = Record<string, Record<string, PlayerRecord>>;

const RECORDS_KEY = `${STORAGE_PREFIX}rekordy`;

function emptyRecord(): PlayerRecord {
  return { highScore: 0, bestLevel: 0 };
}

function isPlayerRecord(value: unknown): value is PlayerRecord {
  if (!value || typeof value !== 'object') return false;
  const v = value as PlayerRecord;
  return typeof v.highScore === 'number' && typeof v.bestLevel === 'number';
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
        if (isPlayerRecord(rec)) {
          out[modeId][playerId] = {
            highScore: Math.max(0, Math.floor(rec.highScore)),
            bestLevel: Math.max(0, Math.floor(rec.bestLevel)),
          };
        }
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

/** Persist score/level if they beat the stored record. */
export function updatePlayerRecord(
  modeId: GameModeId | string,
  playerId: string,
  score: number,
  level: number,
): RecordUpdate {
  const all = loadRecords();
  const previous = all[modeId]?.[playerId] ?? emptyRecord();
  const next: PlayerRecord = {
    highScore: Math.max(previous.highScore, Math.max(0, Math.floor(score))),
    bestLevel: Math.max(previous.bestLevel, Math.max(0, Math.floor(level))),
  };
  const isNewHighScore = next.highScore > previous.highScore;
  const isNewBestLevel = next.bestLevel > previous.bestLevel;
  if (isNewHighScore || isNewBestLevel) {
    if (!all[modeId]) all[modeId] = {};
    all[modeId][playerId] = next;
    saveRecords(all);
  }
  return { previous, next, isNewHighScore, isNewBestLevel };
}

/** Mid-run check: would this score beat the stored high score? */
export function wouldBeatHighScore(
  modeId: GameModeId | string,
  playerId: string,
  score: number,
): boolean {
  return score > getPlayerRecord(modeId, playerId).highScore;
}
