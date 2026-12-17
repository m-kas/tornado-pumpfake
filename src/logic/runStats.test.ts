import { describe, expect, it } from 'vitest';
import {
  buildDebugReport,
  createRunStats,
  favouritePlay,
  noteAction,
  recordClockExpiry,
  recordShot,
  recordTurnover,
  rivalryFact,
  shotAccuracy,
} from './runStats';

describe('runStats', () => {
  it('tracks accuracy, streaks and favourite play', () => {
    const stats = createRunStats(7);
    recordShot(stats, {
      made: true,
      kind: 'swish',
      streak: 1,
      method: { opening: 'crossover', finishing: 'shoot' },
    });
    recordShot(stats, {
      made: true,
      kind: 'rim_in',
      streak: 2,
      method: { opening: 'crossover', finishing: 'shoot' },
    });
    recordShot(stats, { made: false, streak: 0 });
    recordShot(stats, { made: false, blocked: true, streak: 0 });

    expect(stats.shots).toBe(4);
    expect(stats.makes).toBe(2);
    expect(stats.swishes).toBe(1);
    expect(stats.blocks).toBe(1);
    expect(stats.longestStreak).toBe(2);
    expect(shotAccuracy(stats)).toBeCloseTo(0.5);
    expect(favouritePlay(stats)).toBe('Crossover + rzut');
  });

  it('counts turnovers and clock expiries as failed attempts in accuracy', () => {
    const stats = createRunStats(1);
    recordShot(stats, {
      made: true,
      kind: 'swish',
      streak: 1,
      method: { opening: 'none', finishing: 'shoot' },
    });
    recordTurnover(stats);
    recordTurnover(stats);
    recordClockExpiry(stats);
    // 1 make / (1 shot + 2 turnovers + 1 clock) = 25%
    expect(shotAccuracy(stats)).toBeCloseTo(0.25);
  });

  it('picks one rivalry line and puts the action journal in the debug report', () => {
    const stats = createRunStats(36);
    stats.vs['jakub-k33'] = { points: 9, blocks: 0, turnovers: 0 };
    stats.vs['leon-k7'] = { points: 3, blocks: 2, turnovers: 1 };
    noteAction(stats, 120, 'crossover');
    expect(rivalryFact(stats.vs, (id) => id)).toBe('Najczęściej blokował cię leon-k7');
    const report = JSON.parse(buildDebugReport({ seed: 36, level: 4, score: 12, stats })) as {
      kod: string;
      journal: Array<{ at: number; action: string }>;
    };
    expect(report.kod).toBe('10');
    expect(report.journal).toEqual([{ at: 120, action: 'crossover' }]);
  });
});
