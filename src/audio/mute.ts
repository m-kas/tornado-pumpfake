/** Mute preference: localStorage + in-memory flag for {@link playSfx}. */

import { isMuted, setMuted, unlockAudio } from './sfx';

export const MUTE_STORAGE_KEY = 'tpf.v1.mute';

export function loadMutePreference(): boolean {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMutePreference(muted: boolean): boolean {
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}

/** Apply stored mute into the SFX layer (call once at boot). */
export function applyStoredMute(): boolean {
  const muted = loadMutePreference();
  setMuted(muted);
  return muted;
}

/** Toggle mute, persist, and sync the SFX layer. Returns the new muted state. */
export function toggleMute(): boolean {
  const next = !isMuted();
  setMuted(next);
  saveMutePreference(next);
  return next;
}

export { isMuted, setMuted, unlockAudio };
