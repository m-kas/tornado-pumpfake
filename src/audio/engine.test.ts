import { afterEach, describe, expect, it } from 'vitest';
import {
  audioContextNeedsResume,
  isDribbleGateClosed,
  setDribbleGate,
  shouldSuppressByDribbleGate,
} from './engine';
import { SfxId } from './sfx';

afterEach(() => {
  setDribbleGate(false);
});

describe('dribble gate', () => {
  it('suppresses only Dribble while FloorBounce still plays in restart', () => {
    setDribbleGate(true);
    expect(isDribbleGateClosed()).toBe(true);
    expect(shouldSuppressByDribbleGate(SfxId.Dribble)).toBe(true);
    expect(shouldSuppressByDribbleGate(SfxId.FloorBounce)).toBe(false);
    expect(shouldSuppressByDribbleGate(SfxId.Block)).toBe(false);

    setDribbleGate(false);
    expect(shouldSuppressByDribbleGate(SfxId.Dribble)).toBe(false);
  });
});

describe('AudioContext resume', () => {
  it('needs resume when suspended or Safari interrupted, not when running', () => {
    expect(audioContextNeedsResume('suspended')).toBe(true);
    expect(audioContextNeedsResume('interrupted')).toBe(true);
    expect(audioContextNeedsResume('closed')).toBe(true);
    expect(audioContextNeedsResume('running')).toBe(false);
  });
});
