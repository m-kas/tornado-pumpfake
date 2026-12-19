import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MUSIC_KEY, SOUND_KEY, SOUND_SPLIT_MIGRATION_KEY, loadMusicMuted } from '../storage';
import { setMuted } from './engine';
import { isMusicMuted, setMusicMuted, toggleMusicMute } from './music';
import { applyStoredMute, isMuted, toggleMute } from './mute';

const mem = new Map<string, string>();

beforeEach(() => {
  mem.clear();
  setMuted(false);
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
  setMuted(false);
  setMusicMuted(false);
});

describe('mute preference (tpf.v1.dzwiek)', () => {
  it('defaults to unmuted', () => {
    expect(applyStoredMute()).toBe(false);
    expect(isMuted()).toBe(false);
  });

  it('persists toggle via storage key', () => {
    expect(toggleMute()).toBe(true);
    expect(mem.get(SOUND_KEY)).toBe('0');
    setMuted(false);
    expect(applyStoredMute()).toBe(true);
    expect(isMuted()).toBe(true);

    expect(toggleMute()).toBe(false);
    expect(mem.get(SOUND_KEY)).toBe('1');
  });

  it('does not mute music when the speaker is toggled', () => {
    setMusicMuted(false);
    expect(toggleMute()).toBe(true);
    expect(isMuted()).toBe(true);
    expect(isMusicMuted()).toBe(false);
  });

  it('does not mute effects when the note is toggled', () => {
    setMuted(false);
    setMusicMuted(false);
    expect(toggleMusicMute()).toBe(true);
    expect(isMusicMuted()).toBe(true);
    expect(isMuted()).toBe(false);
  });

  it('migrates speaker-off to music-off once', () => {
    mem.set(SOUND_KEY, '0');
    expect(loadMusicMuted()).toBe(false);
    applyStoredMute();
    expect(isMuted()).toBe(true);
    expect(loadMusicMuted()).toBe(true);
    expect(isMusicMuted()).toBe(true);
    expect(mem.get(SOUND_SPLIT_MIGRATION_KEY)).toBe('1');

    mem.set(MUSIC_KEY, '1');
    applyStoredMute();
    expect(loadMusicMuted()).toBe(false);
  });
});
