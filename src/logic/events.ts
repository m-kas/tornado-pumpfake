/** Game event names announced by the Game scene for audio/FX/stats later. */

export const GameEvent = {
  PossessionStart: 'possessionStart',
  ShotStart: 'shotStart',
  ShotReleased: 'shotReleased',
  ShotResolved: 'shotResolved',
  PossessionEnd: 'possessionEnd',
  ShotClockLow: 'shotClockLow',
} as const;

export type GameEventName = (typeof GameEvent)[keyof typeof GameEvent];

export const GAME_EVENT_NAMES: readonly GameEventName[] = Object.values(GameEvent);
