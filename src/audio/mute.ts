/** Mute preference via storage module + in-memory engine flag. */

import { loadSoundMuted, saveSoundMuted } from '../storage';
import { isMuted, setMuted, unlockAudio } from './engine';

/** Apply stored mute into the SFX layer (call once at boot). */
export function applyStoredMute(): boolean {
  const muted = loadSoundMuted();
  setMuted(muted);
  return muted;
}

/** Toggle mute, persist, and sync the engine. Returns the new muted state. */
export function toggleMute(): boolean {
  const next = !isMuted();
  setMuted(next);
  saveSoundMuted(next);
  return next;
}

export { isMuted, setMuted, unlockAudio };
