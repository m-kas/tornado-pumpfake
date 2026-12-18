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

let installed = false;

/** Attach GameEvent + contact listeners and document visibility handling. */
export function installAudioBus(game: Phaser.Game): void {
  if (installed) return;
  installed = true;
  applyStoredMute();

  for (const name of GAME_EVENT_NAMES) {
    game.events.on(name, (payload: Record<string, unknown>) => {
      applyReaction(name as GameEventName, payload);
    });
  }

  game.events.on(AUDIO_CONTACT_EVENT, (payload: AudioContactPayload) => {
    playContact(payload);
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        // Do not flush a queue — just allow the next gesture to resume.
        void resumeAudioIfNeeded();
      }
    });
  }

  // Global pointer resume after browser suspend (any scene).
  game.events.on('resume-audio-gesture', () => {
    void unlockAudio();
    void resumeAudioIfNeeded();
  });
}

/** Emit a visual-frame contact cue on the shared game bus. */
export function emitAudioContact(game: Phaser.Game, payload: AudioContactPayload): void {
  game.events.emit(AUDIO_CONTACT_EVENT, payload);
}
