import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_EVENT_NAMES, GameEvent } from '../logic/events';
import { applyReaction, reactionFor } from './reactions';
import { SfxId } from './sfx';

describe('reactionFor', () => {
  it('maps every GameEvent to a reaction (cue or explicit silence)', () => {
    for (const name of GAME_EVENT_NAMES) {
      const reaction = reactionFor(name, {});
      expect(reaction).toBeDefined();
      expect(Array.isArray(reaction.sfx)).toBe(true);
    }
  });

  it('maps core actions to their cues', () => {
    expect(reactionFor(GameEvent.Crossover).sfx).toEqual([SfxId.Crossover]);
    expect(reactionFor(GameEvent.FakeBitten).sfx).toEqual([SfxId.FakeSqueak]);
    expect(reactionFor(GameEvent.MethodRead).sfx).toEqual([SfxId.MethodBzzt]);
    expect(reactionFor(GameEvent.ShotReleased, { quality: 'ideal' }).sfx).toEqual([
      SfxId.Shot,
      SfxId.IdealDing,
    ]);
    expect(reactionFor(GameEvent.Blocked)).toEqual({ sfx: [], vibrateMs: 30 });
    expect(reactionFor(GameEvent.AnkleBreaker).sfx).toEqual([SfxId.AnkleCrowd]);
    expect(reactionFor(GameEvent.Turnover).sfx).toEqual([SfxId.Whistle]);
    expect(reactionFor(GameEvent.LevelUp).sfx).toEqual([SfxId.LevelFanfare]);
    expect(reactionFor(GameEvent.GameOver).sfx).toEqual([SfxId.GameOver]);
    expect(reactionFor(GameEvent.LifeLost, { cause: 'miss' })).toEqual({
      sfx: [SfxId.LifeLost],
      vibrateMs: 30,
      delayMs: 300,
    });
    expect(reactionFor(GameEvent.LifeLost, { cause: 'block' })).toEqual({
      sfx: [SfxId.LifeLost],
      delayMs: 300,
    });
    expect(reactionFor(GameEvent.LifeRestored).sfx).toEqual([SfxId.LifeGain]);
    expect(reactionFor(GameEvent.RecordBroken).sfx).toEqual([SfxId.RecordFanfare]);
  });

  it('buzzes only when the shot clock expires', () => {
    expect(reactionFor(GameEvent.PossessionEnd, { reason: 'clock' }).sfx).toEqual([SfxId.Buzzer]);
    expect(reactionFor(GameEvent.PossessionEnd, { reason: 'make' }).sfx).toEqual([]);
    expect(reactionFor(GameEvent.ShotClockLow).sfx).toEqual([]);
  });

  it('vibrates on make and plays money/buzzer extras; rim/net stay silent (contact frames)', () => {
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'swish', made: true })).toEqual({
      sfx: [],
      vibrateMs: 15,
    });
    expect(
      reactionFor(GameEvent.ShotResolved, {
        kind: 'swish',
        made: true,
        moneyBall: true,
        buzzerBeater: true,
      }).sfx,
    ).toEqual([SfxId.Buzzer, SfxId.CrowdOoo, SfxId.ChaChing]);
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'rim_out', made: false }).sfx).toEqual([]);
    expect(
      reactionFor(GameEvent.ShotResolved, { kind: 'rim_out', made: false, moneyBall: true }).sfx,
    ).toEqual([]);
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'block', blocked: true }).sfx).toEqual([]);
  });

  it('plays ching on every Money Ball appear; cha-ching only on Money Ball make', () => {
    expect(reactionFor(GameEvent.MoneyBall).sfx).toEqual([SfxId.Ching]);
    expect(reactionFor(GameEvent.ShotResolved, { kind: 'swish', made: true, moneyBall: true }).sfx).toEqual(
      [SfxId.ChaChing],
    );
  });

  it('keeps possession start / shot start silent (no charge sound)', () => {
    expect(reactionFor(GameEvent.PossessionStart).sfx).toEqual([]);
    expect(reactionFor(GameEvent.ShotStart).sfx).toEqual([]);
  });
});

describe('applyReaction', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('plays and vibrates through injected handlers', () => {
    const play = vi.fn();
    const vibrate = vi.fn();
    applyReaction(GameEvent.Blocked, {}, { play, vibrate });
    expect(play).not.toHaveBeenCalled();
    expect(vibrate).toHaveBeenCalledWith(30);
  });

  it('delays life-loss SFX ~300 ms and vibrates except on block', () => {
    const play = vi.fn();
    const vibrate = vi.fn();
    applyReaction(GameEvent.LifeLost, { cause: 'miss' }, { play, vibrate });
    expect(play).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(play).toHaveBeenCalledWith(SfxId.LifeLost);
    expect(vibrate).toHaveBeenCalledWith(30);

    play.mockClear();
    vibrate.mockClear();
    applyReaction(GameEvent.LifeLost, { cause: 'block' }, { play, vibrate });
    vi.advanceTimersByTime(300);
    expect(play).toHaveBeenCalledWith(SfxId.LifeLost);
    expect(vibrate).not.toHaveBeenCalled();
  });
});
