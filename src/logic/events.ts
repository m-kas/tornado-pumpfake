/** Game event names announced by the Game scene for audio/FX/stats later. */

export const GameEvent = {
  PossessionStart: 'possessionStart',
  ShotStart: 'shotStart',
  ShotReleased: 'shotReleased',
  ShotResolved: 'shotResolved',
  PossessionEnd: 'possessionEnd',
  ShotClockLow: 'shotClockLow',
  DefenderStateChanged: 'defenderStateChanged',
  FakeBitten: 'fakeBitten',
  Crossover: 'crossover',
  Blocked: 'blocked',
  AnkleBreaker: 'ankleBreaker',
  Turnover: 'turnover',
  LevelUp: 'levelUp',
  GameOver: 'gameOver',
  MoneyBall: 'moneyBall',
  RecordBroken: 'recordBroken',
  LifeRestored: 'lifeRestored',
  LifeLost: 'lifeLost',
  MethodRead: 'methodRead',
} as const;

export type GameEventName = (typeof GameEvent)[keyof typeof GameEvent];

export const GAME_EVENT_NAMES: readonly GameEventName[] = Object.values(GameEvent);
