import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PLAYER_ID,
  getDeviceHighScore,
  getPlayerRecord,
  loadRecords,
  loadSelectedPlayerId,
  loadMusicMuted,
  loadSoundMuted,
  loadTutorialSeen,
  resolveSelectedPlayerId,
  saveMusicMuted,
  saveRecords,
  saveSelectedPlayerId,
  saveSoundMuted,
  saveTutorialSeen,
  migrateSpeakerMuteToMusic,
  MUSIC_KEY,
  SOUND_KEY,
  SOUND_SPLIT_MIGRATION_KEY,
  TUTORIAL_KEY,
  updatePlayerRecord,
  wouldBeatHighScore,
  playerHasCoachStar,
  loadCoachUnlocked,
  saveCoachUnlocked,
  COACH_UNLOCK_KEY,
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

  it('keeps maksymilian-c99 records under that stable id', () => {
    updatePlayerRecord('classic', 'maksymilian-c99', 80, 6);
    expect(getPlayerRecord('classic', 'maksymilian-c99').highScore).toBe(80);
    expect(getPlayerRecord('classic', 'maks-c99').highScore).toBe(0);
    expect(getDeviceHighScore('classic')).toBe(80);
    saveSelectedPlayerId('maksymilian-c99');
    expect(loadSelectedPlayerId(['leon-k7', 'maksymilian-c99'])).toBe('maksymilian-c99');
  });

  it('stores sound mute under tpf.v1.dzwiek (1=on, 0=muted)', () => {
    expect(loadSoundMuted()).toBe(false);
    expect(saveSoundMuted(true)).toBe(true);
    expect(mem.get(SOUND_KEY)).toBe('0');
    expect(loadSoundMuted()).toBe(true);
    saveSoundMuted(false);
    expect(mem.get(SOUND_KEY)).toBe('1');
    expect(loadSoundMuted()).toBe(false);
  });

  it('stores music mute under tpf.v1.muzyka (1=on, 0=muted)', () => {
    expect(loadMusicMuted()).toBe(false);
    expect(saveMusicMuted(true)).toBe(true);
    expect(mem.get(MUSIC_KEY)).toBe('0');
    expect(loadMusicMuted()).toBe(true);
    saveMusicMuted(false);
    expect(mem.get(MUSIC_KEY)).toBe('1');
    expect(loadMusicMuted()).toBe(false);
  });

  it('migrates a muted speaker to muted music once', () => {
    mem.set(SOUND_KEY, '0');
    migrateSpeakerMuteToMusic();
    expect(mem.get(MUSIC_KEY)).toBe('0');
    expect(mem.get(SOUND_SPLIT_MIGRATION_KEY)).toBe('1');
    mem.set(MUSIC_KEY, '1');
    migrateSpeakerMuteToMusic();
    expect(mem.get(MUSIC_KEY)).toBe('1');
  });

  it('keeps the coach record and TRENER POKONANY star after reload', () => {
    updatePlayerRecord('classic', 'leon-k7', 40, 4);
    updatePlayerRecord('coach', 'leon-k7', 64, 5);
    const raw = mem.get('tpf.v1.rekordy');
    expect(raw).toBeTruthy();
    mem.clear();
    mem.set('tpf.v1.rekordy', raw!);
    expect(getPlayerRecord('coach', 'leon-k7')).toMatchObject({
      highScore: 64,
      bestLevel: 5,
      gamesPlayed: 1,
    });
    expect(getPlayerRecord('classic', 'leon-k7').highScore).toBe(40);
    expect(playerHasCoachStar('leon-k7', 5)).toBe(true);
    expect(playerHasCoachStar('hubert-r8', 5)).toBe(false);
    saveCoachUnlocked(true);
    const unlocked = mem.get(COACH_UNLOCK_KEY);
    mem.delete(COACH_UNLOCK_KEY);
    expect(loadCoachUnlocked()).toBe(false);
    mem.set(COACH_UNLOCK_KEY, unlocked!);
    expect(loadCoachUnlocked()).toBe(true);
  });

  it('stores tutorial seen under tpf.v1.samouczek', () => {
    expect(loadTutorialSeen()).toBe(false);
    expect(saveTutorialSeen(true)).toBe(true);
    expect(mem.get(TUTORIAL_KEY)).toBe('1');
    expect(loadTutorialSeen()).toBe(true);
    saveTutorialSeen(false);
    expect(mem.get(TUTORIAL_KEY)).toBe('0');
    expect(loadTutorialSeen()).toBe(false);
  });
});
