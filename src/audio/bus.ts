import type Phaser from 'phaser';
import { GAME_EVENT_NAMES, type GameEventName } from '../logic/events';
import { applyStoredMute } from './mute';
import { applyReaction } from './reactions';

let installed = false;

/** Attach one global GameEvent → SFX/haptics listener for the Phaser game. */
export function installAudioBus(game: Phaser.Game): void {
  if (installed) return;
  installed = true;
  applyStoredMute();

  for (const name of GAME_EVENT_NAMES) {
    game.events.on(name, (payload: Record<string, unknown>) => {
      applyReaction(name as GameEventName, payload);
    });
  }
}
