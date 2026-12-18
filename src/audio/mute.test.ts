import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  applyStoredMute,
  isMuted,
  loadMutePreference,
  MUTE_STORAGE_KEY,
  saveMutePreference,
  setMuted,
  toggleMute,
} from './mute';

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
});

describe('mute preference', () => {
  it('defaults to unmuted', () => {
    expect(loadMutePreference()).toBe(false);
    expect(isMuted()).toBe(false);
  });

  it('persists toggle across applyStoredMute', () => {
    expect(toggleMute()).toBe(true);
    expect(mem.get(MUTE_STORAGE_KEY)).toBe('1');
    setMuted(false);
    expect(applyStoredMute()).toBe(true);
    expect(isMuted()).toBe(true);

    expect(toggleMute()).toBe(false);
    expect(mem.get(MUTE_STORAGE_KEY)).toBe('0');
  });

  it('survives saveMutePreference round-trip', () => {
    expect(saveMutePreference(true)).toBe(true);
    expect(loadMutePreference()).toBe(true);
  });
});
