import type Phaser from 'phaser';
import { GAME_EVENT_NAMES, type GameEventName } from '../logic/events';
import {
  AUDIO_CONTACT_EVENT,
  playContact,
  type AudioContactPayload,
} from './contact';
import { applyStoredMute, unlockAudio } from './mute';
import { applyReaction } from './reactions';
import { resumeAudioIfNeeded } from './engine';
import { onMusicDocumentHidden, onMusicDocumentVisible } from './music';

let installed = false;
/** When false, GameEvent / contact SFX+vibrate are skipped (title demo). Music stays. */
let sfxEffectsEnabled = true;

/** Gate effect SFX/vibrate without touching user mute or music. */
export function setSfxEffectsEnabled(enabled: boolean): void {
  sfxEffectsEnabled = enabled;
}

export function areSfxEffectsEnabled(): boolean {
  return sfxEffectsEnabled;
}

/** Attach GameEvent + contact listeners and canvas / visibility audio resume. */
export function installAudioBus(game: Phaser.Game): void {
  if (installed) return;
  installed = true;
  applyStoredMute();

  for (const name of GAME_EVENT_NAMES) {
    game.events.on(name, (payload: Record<string, unknown>) => {
      if (!sfxEffectsEnabled) return;
      applyReaction(name as GameEventName, payload);
    });
  }

  game.events.on(AUDIO_CONTACT_EVENT, (payload: AudioContactPayload) => {
    if (!sfxEffectsEnabled) return;
    playContact(payload);
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        onMusicDocumentHidden();
      } else {
        void resumeAudioIfNeeded();
        void onMusicDocumentVisible();
      }
    });
  }

  const onPointerGesture = (): void => {
    void unlockAudio();
    void resumeAudioIfNeeded();
  };

  const bindCanvasResume = (): boolean => {
    const canvas = game.canvas;
    if (!canvas) return false;
    // pointerdown + pointerup/touchend: iPhone often unlocks AudioContext on finger release.
    canvas.addEventListener('pointerdown', onPointerGesture, { passive: true });
    canvas.addEventListener('pointerup', onPointerGesture, { passive: true });
    canvas.addEventListener('touchend', onPointerGesture, { passive: true });
    return true;
  };

  if (!bindCanvasResume()) {
    game.events.once('ready', () => {
      bindCanvasResume();
    });
  }
}

/** Emit a visual-frame contact cue on the shared game bus. */
export function emitAudioContact(game: Phaser.Game, payload: AudioContactPayload): void {
  game.events.emit(AUDIO_CONTACT_EVENT, payload);
}
