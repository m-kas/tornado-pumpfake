import { describe, expect, it, vi } from 'vitest';
import { GameEvent } from '../logic/events';
import { applyReaction, reactionFor } from './reactions';
import { SfxId } from './sfx';

describe('reactionFor', () => {
  it('maps core actions to their cues', () => {
    expect(reactionFor(GameEvent.PossessionStart)?.sfx).toBe(SfxId.Dribble);
    expect(reactionFor(GameEvent.Crossover)?.sfx).toBe(SfxId.Crossover);
    expect(reactionFor(GameEvent.ShotReleased)?.sfx).toBe(SfxId.Shot);
    expect(reactionFor(GameEvent.Blocked)).toEqual({ sfx: SfxId.Block, vibrateMs: 50 });
    expect(reactionFor(GameEvent.AnkleBreaker)?.sfx).toBe(SfxId.CrowdOoo);
    expect(reactionFor(GameEvent.LevelUp)?.sfx).toBe(SfxId.LevelUp);
    expect(reactionFor(GameEvent.GameOver)?.sfx).toBe(SfxId.GameOver);
  });

  it('buzzes only when the shot clock expires', () => {
    expect(reactionFor(GameEvent.PossessionEnd, { reason: 'clock' })?.sfx).toBe(SfxId.Buzzer);
    expect(reactionFor(GameEvent.PossessionEnd, { reason: 'make' })).toBeNull();
    expect(reactionFor(GameEvent.ShotClockLow)).toBeNull();
  });

  it('picks swish / rim / vibrate from shot_resolved', () => {
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'swish', made: true })).toEqual({
      sfx: SfxId.Swish,
      vibrateMs: 35,
    });
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'layup', made: true })).toEqual({
      sfx: SfxId.Swish,
      vibrateMs: 35,
    });
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'rim_in', made: true })).toEqual({
      sfx: SfxId.Rim,
      vibrateMs: 35,
    });
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'rim_out', made: false })?.sfx).toBe(
      SfxId.Rim,
    );
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'block', made: false, blocked: true })).toBeNull();
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'airball', made: false })).toBeNull();
  });
});

describe('applyReaction', () => {
  it('plays and vibrates through injected handlers', () => {
    const play = vi.fn();
    const vibrate = vi.fn();
    applyReaction(GameEvent.Blocked, {}, { play, vibrate });
    expect(play).toHaveBeenCalledWith(SfxId.Block);
    expect(vibrate).toHaveBeenCalledWith(50);
  });
});
