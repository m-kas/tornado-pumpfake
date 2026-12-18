/**
 * Maps GameEvent payloads → SFX / haptics.
 * Pure mapping stays testable; side effects go through injectable play/vibrate.
 */

import { GameEvent, type GameEventName } from '../logic/events';
import { playSfx, SfxId, type SfxIdName } from './sfx';
import { vibrate } from './vibrate';

export type ShotResolvedPayload = {
  kind?: string;
  made?: boolean;
  blocked?: boolean;
};

export type PossessionEndPayload = {
  reason?: string;
};

export type Reaction = {
  sfx?: SfxIdName;
  vibrateMs?: number;
};

/** Which cue (and optional vibrate) a game event should trigger. */
export function reactionFor(
  event: GameEventName,
  payload?: ShotResolvedPayload | PossessionEndPayload | Record<string, unknown>,
): Reaction | null {
  switch (event) {
    case GameEvent.PossessionStart:
      return { sfx: SfxId.Dribble };
    case GameEvent.Crossover:
      return { sfx: SfxId.Crossover };
    case GameEvent.ShotReleased:
      return { sfx: SfxId.Shot };
    case GameEvent.Blocked:
      return { sfx: SfxId.Block, vibrateMs: 50 };
    case GameEvent.AnkleBreaker:
      return { sfx: SfxId.CrowdOoo };
    case GameEvent.LevelUp:
      return { sfx: SfxId.LevelUp };
    case GameEvent.GameOver:
      return { sfx: SfxId.GameOver };
    case GameEvent.PossessionEnd: {
      const reason = (payload as PossessionEndPayload | undefined)?.reason;
      if (reason === 'clock') return { sfx: SfxId.Buzzer };
      return null;
    }
    case GameEvent.ShotResolved: {
      const shot = payload as ShotResolvedPayload | undefined;
      if (!shot) return null;
      if (shot.blocked || shot.kind === 'block') {
        // Block SFX already fired from GameEvent.Blocked.
        return null;
      }
      if (shot.made) {
        if (shot.kind === 'swish' || shot.kind === 'layup') {
          return { sfx: SfxId.Swish, vibrateMs: 35 };
        }
        if (shot.kind === 'rim_in') {
          return { sfx: SfxId.Rim, vibrateMs: 35 };
        }
        return { vibrateMs: 35 };
      }
      if (shot.kind === 'rim_out' || shot.kind === 'bounce_out' || shot.kind === 'rim_in') {
        return { sfx: SfxId.Rim };
      }
      return null;
    }
    default:
      return null;
  }
}

export type ReactionHandlers = {
  play: (id: SfxIdName) => void;
  vibrate: (ms: number) => void;
};

const defaultHandlers: ReactionHandlers = {
  play: playSfx,
  vibrate,
};

/** Apply a mapped reaction through play/vibrate hooks. */
export function applyReaction(
  event: GameEventName,
  payload?: Record<string, unknown>,
  handlers: ReactionHandlers = defaultHandlers,
): Reaction | null {
  const reaction = reactionFor(event, payload);
  if (!reaction) return null;
  if (reaction.sfx) handlers.play(reaction.sfx);
  if (reaction.vibrateMs !== undefined) handlers.vibrate(reaction.vibrateMs);
  return reaction;
}
