/** Mute preference via storage module + in-memory engine flag. */

import { loadSoundMuted, migrateSpeakerMuteToMusic, saveSoundMuted } from '../storage';
import { isMuted, setMuted, unlockAudio as unlockEngine } from './engine';
import { applyStoredMusicMute, ensureMusicPlaying, syncMusicGain } from './music';

/** Apply stored mute into the SFX layer (call once at boot). */
export function applyStoredMute(): boolean {
  migrateSpeakerMuteToMusic();
  const muted = loadSoundMuted();
  setMuted(muted);
  applyStoredMusicMute();
  syncMusicGain();
  return muted;
}

/** Toggle mute, persist, and sync the engine. Returns the new muted state. */
export function toggleMute(): boolean {
  const next = !isMuted();
  setMuted(next);
  saveSoundMuted(next);
  return next;
}

/** Unlock AudioContext, pre-build SFX, and start the music bed once. */
export async function unlockAudio(): Promise<void> {
  await unlockEngine();
  await ensureMusicPlaying();
}

export { isMuted, setMuted };
