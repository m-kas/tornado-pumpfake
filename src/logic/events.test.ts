import { describe, expect, it } from 'vitest';
import { GAME_EVENT_NAMES, GameEvent } from './events';

describe('GameEvent', () => {
  it('lists stage-1 through stage-3 event names', () => {
    expect(GAME_EVENT_NAMES).toEqual(
      expect.arrayContaining([
        GameEvent.PossessionStart,
        GameEvent.ShotStart,
        GameEvent.ShotReleased,
        GameEvent.ShotResolved,
        GameEvent.PossessionEnd,
        GameEvent.ShotClockLow,
        GameEvent.DefenderStateChanged,
        GameEvent.FakeBitten,
        GameEvent.Crossover,
        GameEvent.Blocked,
        GameEvent.AnkleBreaker,
        GameEvent.Turnover,
        GameEvent.LevelUp,
        GameEvent.GameOver,
        GameEvent.MoneyBall,
        GameEvent.RecordBroken,
        GameEvent.LifeRestored,
        GameEvent.LifeLost,
        GameEvent.MethodRead,
      ]),
    );
    expect(GAME_EVENT_NAMES).toHaveLength(19);
  });
});
