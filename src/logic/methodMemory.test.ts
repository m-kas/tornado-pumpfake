import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import {
  createMethodMemory,
  isReadArmed,
  methodAttemptMatches,
  readModifiers,
  recordScoringMethod,
} from './methodMemory';

const memCfg = CONFIG.levels[3].defender!.methodMemory;

describe('methodMemory', () => {
  it('arms after two identical makes and clears on a different method', () => {
    let state = createMethodMemory();
    const crossDrive = { opening: 'crossover' as const, finishing: 'drive' as const };
    const fakeShoot = { opening: 'fake' as const, finishing: 'shoot' as const };

    state = recordScoringMethod(state, crossDrive);
    expect(state.makeStreak).toBe(1);
    expect(isReadArmed(state, memCfg)).toBe(false);

    state = recordScoringMethod(state, crossDrive);
    expect(state.makeStreak).toBe(2);
    expect(isReadArmed(state, memCfg)).toBe(true);

    state = recordScoringMethod(state, fakeShoot);
    expect(state.makeStreak).toBe(1);
    expect(isReadArmed(state, memCfg)).toBe(false);
  });

  it('applies reaction/bite modifiers and announces once', () => {
    let state = createMethodMemory();
    const method = { opening: 'crossover' as const, finishing: 'drive' as const };
    state = recordScoringMethod(state, method);
    state = recordScoringMethod(state, method);

    const mid = { opening: 'crossover' as const, finishing: 'none' as const };
    expect(methodAttemptMatches(method, mid)).toBe(true);

    const first = readModifiers(state, memCfg, mid);
    expect(first.modifiers.active).toBe(true);
    expect(first.modifiers.announce).toBe(true);
    expect(first.modifiers.reactionFactor).toBe(0.5);
    expect(first.modifiers.bitePenalty).toBe(0.3);
    state = first.nextState;

    const second = readModifiers(state, memCfg, mid);
    expect(second.modifiers.active).toBe(true);
    expect(second.modifiers.announce).toBe(false);
  });

  it('stays off when profile memory is disabled', () => {
    let state = createMethodMemory();
    const method = { opening: 'fake' as const, finishing: 'drive' as const };
    state = recordScoringMethod(state, method);
    state = recordScoringMethod(state, method);
    const off = CONFIG.levels[2].defender!.methodMemory;
    expect(isReadArmed(state, off)).toBe(false);
  });
});
