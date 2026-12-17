import { describe, expect, it } from 'vitest';
import {
  consecutiveCrossovers,
  consecutiveFakes,
  createPossessionLog,
  logAction,
  logDefenderState,
  scoringMethod,
} from './possessionLog';

describe('possessionLog streaks', () => {
  it('counts trailing fakes and resets on another action', () => {
    const log = createPossessionLog();
    logAction(log, 0, 'fake');
    logAction(log, 1, 'fake');
    expect(consecutiveFakes(log)).toBe(2);
    logAction(log, 2, 'crossover');
    expect(consecutiveFakes(log)).toBe(0);
    expect(consecutiveCrossovers(log)).toBe(1);
  });

  it('ignores defender rows when counting streaks', () => {
    const log = createPossessionLog();
    logAction(log, 0, 'crossover');
    logDefenderState(log, 1, 'PRZESUWA_SIE', 'left');
    logAction(log, 2, 'crossover');
    expect(consecutiveCrossovers(log)).toBe(2);
  });
});

describe('scoringMethod', () => {
  it('detects fake + shoot', () => {
    const log = createPossessionLog();
    logAction(log, 0, 'fake');
    logAction(log, 1, 'shoot');
    expect(scoringMethod(log)).toEqual({ opening: 'fake', finishing: 'shoot' });
  });

  it('detects crossover + drive', () => {
    const log = createPossessionLog();
    logAction(log, 0, 'crossover');
    logAction(log, 1, 'drive');
    expect(scoringMethod(log)).toEqual({ opening: 'crossover', finishing: 'drive' });
  });

  it('detects fake + crossover combo finish', () => {
    const log = createPossessionLog();
    logAction(log, 0, 'fake');
    logAction(log, 1, 'crossover');
    logAction(log, 2, 'shoot');
    expect(scoringMethod(log)).toEqual({ opening: 'combo', finishing: 'shoot' });
  });

  it('returns none when empty', () => {
    expect(scoringMethod(createPossessionLog())).toEqual({ opening: 'none', finishing: 'none' });
  });
});
