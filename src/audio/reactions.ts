/**
 * Maps GameEvent payloads → SFX / haptics.
 * Every events.ts name maps to a cue or explicit silence (for tests).
 */

import { GameEvent, type GameEventName } from '../logic/events';
import { playSfx } from './engine';
import { SfxId, type SfxIdName } from './sfx';
import { vibrate } from './vibrate';

export type ShotResolvedPayload = {
  kind?: string;
  made?: boolean;
  blocked?: boolean;
  buzzerBeater?: boolean;
  moneyBall?: boolean;
};

export type PossessionEndPayload = {
  reason?: string;
};

export type ShotReleasedPayload = {
  quality?: string;
};

export type LifeLostPayload = {
  cause?: string;
};

export type Reaction = {
  /** One or more cues; empty = explicit silence for this event. */
  sfx: SfxIdName[];
  vibrateMs?: number;
  /** Delay SFX/vibrate (e.g. life-loss thud after block slap / whistle). */
  delayMs?: number;
};

/** Which cue(s) (and optional vibrate) a game event should trigger. */
export function reactionFor(
  event: GameEventName,
  payload?:
    | ShotResolvedPayload
    | PossessionEndPayload
    | ShotReleasedPayload
    | LifeLostPayload
    | Record<string, unknown>,
): Reaction {
  switch (event) {
    case GameEvent.PossessionStart:
    case GameEvent.ShotStart:
    case GameEvent.ShotClockLow:
    case GameEvent.DefenderStateChanged:
      return { sfx: [] }; // dribble/ticks/charge from anim or scene

    case GameEvent.Crossover:
      return { sfx: [SfxId.Crossover] };

    case GameEvent.FakeBitten:
      // Shoes only — crowd “ooo” is reserved for block + buzzer make.
      return { sfx: [SfxId.FakeSqueak] };

    case GameEvent.MethodRead:
      return { sfx: [SfxId.MethodBzzt] };

    case GameEvent.ShotReleased: {
      const quality = (payload as ShotReleasedPayload | undefined)?.quality;
      const sfx: SfxIdName[] = [SfxId.Shot];
      if (quality === 'ideal') sfx.push(SfxId.IdealDing);
      return { sfx };
    }

    case GameEvent.Blocked:
      // Contact slap plays on block-hand frame; event only vibrates.
      return { sfx: [], vibrateMs: 30 };

    case GameEvent.AnkleBreaker:
      return { sfx: [SfxId.AnkleCrowd] };

    case GameEvent.Turnover:
      return { sfx: [SfxId.Whistle] };

    case GameEvent.LevelUp:
      return { sfx: [SfxId.LevelFanfare] };

    case GameEvent.GameOver:
      return { sfx: [SfxId.GameOver] };

    case GameEvent.MoneyBall:
      return { sfx: [SfxId.Ching] };

    case GameEvent.RecordBroken:
      return { sfx: [SfxId.RecordFanfare] };

    case GameEvent.LifeRestored:
      return { sfx: [SfxId.LifeGain] };

    case GameEvent.LifeLost: {
      // Thud (+ vibe) after the cause. Block already vibrates once via Blocked — skip vibe there.
      const cause = (payload as LifeLostPayload | undefined)?.cause;
      if (cause === 'block') return { sfx: [SfxId.LifeLost], delayMs: 300 };
      return { sfx: [SfxId.LifeLost], vibrateMs: 30, delayMs: 300 };
    }

    case GameEvent.PossessionEnd: {
      const reason = (payload as PossessionEndPayload | undefined)?.reason;
      if (reason === 'clock') return { sfx: [SfxId.Buzzer] };
      return { sfx: [] };
    }

    case GameEvent.ShotResolved: {
      const shot = payload as ShotResolvedPayload | undefined;
      if (!shot) return { sfx: [] };
      // Rim / net / floor / block contact SFX come from flight frames.
      if (shot.blocked || shot.kind === 'block') return { sfx: [] };

      const sfx: SfxIdName[] = [];
      if (shot.made) {
        if (shot.buzzerBeater) {
          sfx.push(SfxId.Buzzer, SfxId.CrowdOoo);
        }
        if (shot.moneyBall) sfx.push(SfxId.ChaChing);
        return { sfx, vibrateMs: 15 };
      }
      // Money Ball miss has no special cue (rim/net/floor from contact frames).
      return { sfx: [] };
    }

    default: {
      const _exhaustive: never = event;
      void _exhaustive;
      return { sfx: [] };
    }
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
): Reaction {
  const reaction = reactionFor(event, payload);
  const run = (): void => {
    for (const id of reaction.sfx) handlers.play(id);
    if (reaction.vibrateMs !== undefined) handlers.vibrate(reaction.vibrateMs);
  };
  if (reaction.delayMs && reaction.delayMs > 0) {
    setTimeout(run, reaction.delayMs);
  } else {
    run();
  }
  return reaction;
}
