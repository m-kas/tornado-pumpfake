import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PLAYER_ID,
  getDeviceHighScore,
  getPlayerRecord,
  loadRecords,
  loadSelectedPlayerId,
  resolveSelectedPlayerId,
  saveRecords,
  saveSelectedPlayerId,
  updatePlayerRecord,
  wouldBeatHighScore,
} from './storage';

const mem = new Map<string, string>();

beforeEach(() => {
  mem.clear();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
    },
  });
});

afterEach(() => {
  mem.clear();
});

describe('storage records', () => {
  it('defaults to empty records', () => {
    expect(loadRecords()).toEqual({});
    expect(getPlayerRecord('classic')).toEqual({
      highScore: 0,
      bestLevel: 0,
      gamesPlayed: 0,
      vs: {},
    });
  });

  it('stores mode → player → result and updates highs', () => {
    const first = updatePlayerRecord('classic', DEFAULT_PLAYER_ID, 40, 3);
    expect(first.isNewHighScore).toBe(true);
    expect(first.next.highScore).toBe(40);

    const lower = updatePlayerRecord('classic', DEFAULT_PLAYER_ID, 10, 2);
    expect(lower.isNewHighScore).toBe(false);
    expect(lower.next.highScore).toBe(40);

    const higher = updatePlayerRecord('classic', DEFAULT_PLAYER_ID, 55, 5);
    expect(higher.isNewHighScore).toBe(true);
    expect(higher.isNewBestLevel).toBe(true);
    expect(getPlayerRecord('classic').highScore).toBe(55);
    expect(wouldBeatHighScore('classic', DEFAULT_PLAYER_ID, 56)).toBe(true);
    expect(wouldBeatHighScore('classic', DEFAULT_PLAYER_ID, 55)).toBe(false);
  });

  it('ignores corrupt JSON', () => {
    mem.set('tpf.v1.rekordy', '{not-json');
    expect(loadRecords()).toEqual({});
    saveRecords({ classic: { default: { highScore: 1, bestLevel: 1, gamesPlayed: 0, vs: {} } } });
    expect(getPlayerRecord('classic').highScore).toBe(1);
  });

  it('keeps removed players records and falls back when the saved id left the roster', () => {
    updatePlayerRecord('classic', 'old-id', 80, 4, {
      'leon-k7': { points: 10, blocks: 2, turnovers: 1 },
    });
    updatePlayerRecord('classic', 'leon-k7', 40, 3);
    expect(getPlayerRecord('classic', 'old-id').highScore).toBe(80);
    expect(getPlayerRecord('classic', 'old-id').vs['leon-k7']?.blocks).toBe(2);
    expect(getPlayerRecord('classic', 'leon-k7').gamesPlayed).toBe(1);
    expect(getDeviceHighScore('classic')).toBe(80);

    const ids = ['leon-k7', 'hubert-r8'];
    expect(resolveSelectedPlayerId('old-id', ids)).toBe('leon-k7');
    saveSelectedPlayerId('hubert-r8');
    expect(loadSelectedPlayerId(ids)).toBe('hubert-r8');
    saveSelectedPlayerId('missing');
    expect(loadSelectedPlayerId(ids)).toBe('leon-k7');
    expect(mem.get('tpf.v1.zawodnik')).toBe('missing');
  });

  it('folds maksymilian-c99 into maks-c99 and drops the old key', () => {
    mem.set(
      'tpf.v1.rekordy',
      JSON.stringify({
        classic: {
          'maksymilian-c99': {
            highScore: 80,
            bestLevel: 6,
            gamesPlayed: 4,
            vs: { 'leon-k7': { points: 10, blocks: 1, turnovers: 0 } },
          },
          'leon-k7': {
            highScore: 20,
            bestLevel: 2,
            gamesPlayed: 1,
            vs: {
              'maksymilian-c99': { points: 3, blocks: 2, turnovers: 1 },
              'maks-c99': { points: 1, blocks: 0, turnovers: 0 },
            },
          },
          'maks-c99': {
            highScore: 50,
            bestLevel: 4,
            gamesPlayed: 2,
            vs: { 'leon-k7': { points: 5, blocks: 0, turnovers: 1 } },
          },
        },
        trainer: {
          'maksymilian-c99': { highScore: 12, bestLevel: 3, gamesPlayed: 1, vs: {} },
        },
      }),
    );
    mem.set('tpf.v1.zawodnik', 'maksymilian-c99');

    let writes = 0;
    const storage = globalThis.localStorage;
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (key: string, value: string) => {
      writes += 1;
      setItem(key, value);
    };

    const record = getPlayerRecord('classic', 'maks-c99');
    expect(record).toEqual({
      highScore: 80,
      bestLevel: 6,
      gamesPlayed: 6,
      vs: { 'leon-k7': { points: 15, blocks: 1, turnovers: 1 } },
    });
    expect(getPlayerRecord('classic', 'maksymilian-c99')).toEqual(record);
    expect(getPlayerRecord('trainer', 'maks-c99').highScore).toBe(12);
    expect(writes).toBe(1);

    const stored = JSON.parse(mem.get('tpf.v1.rekordy') ?? '{}') as {
      classic: Record<string, { highScore: number; vs: Record<string, { points: number; blocks: number; turnovers: number }> }>;
      trainer: Record<string, { highScore: number }>;
    };
    expect(stored.classic['maksymilian-c99']).toBeUndefined();
    expect(stored.classic['maks-c99']?.highScore).toBe(80);
    expect(stored.classic['leon-k7']?.vs['maksymilian-c99']).toBeUndefined();
    expect(stored.classic['leon-k7']?.vs['maks-c99']).toEqual({ points: 4, blocks: 2, turnovers: 1 });
    expect(stored.trainer?.['maksymilian-c99']).toBeUndefined();
    expect(stored.trainer?.['maks-c99']?.highScore).toBe(12);
    expect(getDeviceHighScore('classic')).toBe(80);
    expect(wouldBeatHighScore('classic', 'maks-c99', 80)).toBe(false);
    expect(wouldBeatHighScore('classic', 'maksymilian-c99', 81)).toBe(true);

    const continued = updatePlayerRecord('classic', 'maksymilian-c99', 60, 5, {
      'maksymilian-c99': { points: 2, blocks: 0, turnovers: 0 },
    });
    expect(continued.isNewHighScore).toBe(false);
    expect(continued.next.highScore).toBe(80);
    expect(continued.next.gamesPlayed).toBe(7);
    expect(continued.next.vs['maks-c99']).toEqual({ points: 2, blocks: 0, turnovers: 0 });
    expect(continued.next.vs['maksymilian-c99']).toBeUndefined();
    expect(JSON.parse(mem.get('tpf.v1.rekordy') ?? '{}').classic['maksymilian-c99']).toBeUndefined();

    expect(loadSelectedPlayerId(['leon-k7', 'maks-c99'])).toBe('maks-c99');
    expect(mem.get('tpf.v1.zawodnik')).toBe('maks-c99');

    mem.set('tpf.v1.zawodnik', 'maksymilian-c99');
    expect(loadSelectedPlayerId(['leon-k7'])).toBe('leon-k7');
    expect(mem.get('tpf.v1.zawodnik')).toBe('maksymilian-c99');
  });
});
