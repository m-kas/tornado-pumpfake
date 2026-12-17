import { describe, expect, it } from 'vitest';
import { GAME_EVENT_NAMES, GameEvent } from './events';

describe('GameEvent', () => {
  it('lists the stage-1 event names', () => {
    expect(GAME_EVENT_NAMES).toEqual(
      expect.arrayContaining([
        GameEvent.PossessionStart,
        GameEvent.ShotStart,
        GameEvent.ShotReleased,
        GameEvent.ShotResolved,
        GameEvent.PossessionEnd,
        GameEvent.ShotClockLow,
      ]),
    );
    expect(GAME_EVENT_NAMES).toHaveLength(6);
  });
});
