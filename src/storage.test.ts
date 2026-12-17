import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PLAYER_ID,
  getPlayerRecord,
  loadRecords,
  saveRecords,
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
    expect(getPlayerRecord('classic')).toEqual({ highScore: 0, bestLevel: 0 });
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
    saveRecords({ classic: { default: { highScore: 1, bestLevel: 1 } } });
    expect(getPlayerRecord('classic').highScore).toBe(1);
  });
});
