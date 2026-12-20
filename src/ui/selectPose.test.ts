import { describe, expect, it } from 'vitest';
import {
  ATK,
  attackerFrames,
  attackerKey,
  ballInHand,
  heightOf,
  lookOf,
  matchAttackerKey,
} from '../gfx/actors';
import { handOf, type RosterPlayer } from '../data/roster';
import {
  SELECT_CONFIRM_STEPS,
  confirmFramesAfterSheetStick,
  selectFacingKey,
  selectHeldBallOffset,
  selectSheetFrame,
} from './selectPose';

describe('select pose', () => {
  it('keeps the current frame when the sheet key changes', () => {
    const start = selectSheetFrame(ATK.fakePump, attackerKey('leon-k7'));
    const switched = selectSheetFrame(start.frame, 'atk-leon-k7-m');
    expect(switched.frame).toBe(ATK.fakePump);
    expect(switched.key).toBe('atk-leon-k7-m');
  });

  it('walks confirm through fakeSet, fakePump and release after a sheet stick', () => {
    const frames = confirmFramesAfterSheetStick();
    expect(frames).toEqual(SELECT_CONFIRM_STEPS.map((step) => step.frame));
    expect(frames).toContain(ATK.fakeSet);
    expect(frames).toContain(ATK.fakePump);
    expect(frames).toContain(ATK.release);
    const pump = ballInHand(ATK.fakePump);
    expect(pump).toEqual({ x: 0, y: -25 });
  });

  it('puts a left-handed held ball on the left of the sprite', () => {
    expect(selectHeldBallOffset(-1, 3)).toEqual({ x: -18, y: -24 });
    expect(selectHeldBallOffset(1, 3)).toEqual({ x: 18, y: -24 });
    expect(selectFacingKey('leon-k7', 'lewa', -1)).toBe(attackerKey('leon-k7'));
    expect(selectFacingKey('leon-k7', 'lewa', 1)).toBe('atk-leon-k7-m');
  });
});

describe('match attacker sheet', () => {
  it('gives a left-handed player atk-<id> with left-hand frames', () => {
    const player: RosterPlayer = {
      id: 'lewy-test',
      nr: 29,
      nazwa: 'LEWY T.',
      reka: 'lewa',
      wzrost: 'niski',
      fryzura: 'krecone',
    };
    expect(matchAttackerKey(player.id)).toBe(`atk-${player.id}`);
    expect(matchAttackerKey(player.id)).toBe(attackerKey(player.id));
    const frames = attackerFrames(
      heightOf(player),
      player.nr,
      handOf(player),
      lookOf(player).fryzura,
    );
    expect(handOf(player)).toBe('lewa');
    expect(frames).toEqual(attackerFrames(heightOf(player), player.nr, 'lewa', 'krecone'));
  });
});
