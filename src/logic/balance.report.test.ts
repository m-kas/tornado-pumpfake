import { describe, expect, it } from 'vitest';
import {
  formatStrategyTable,
  median,
  runStrategyBattery,
  simulateRound,
  type StrategyName,
} from './balanceSim';

const STRATEGIES: StrategyName[] = [
  'immediate_shot',
  'cross_shot',
  'double_cross_shot',
  'fake_drive',
  'fake_cross_shot',
  'random',
];

const LEVELS = [2, 3, 4, 5, 6];
const N = 1000;

describe('balance simulation', () => {
  it('keeps strategy score rates in a healthy band on levels 2–6', () => {
    const rows = runStrategyBattery(LEVELS, STRATEGIES, N, 2026);
    // eslint-disable-next-line no-console
    console.log('\n' + formatStrategyTable(rows) + '\n');

    for (const level of LEVELS) {
      const atLevel = rows.filter((r) => r.level === level);
      for (const row of atLevel) {
        expect(row.scoreRate, `${row.strategy} @ L${level}`).toBeLessThanOrEqual(0.85);
      }
      const withFake = atLevel.filter(
        (r) => r.strategy === 'fake_drive' || r.strategy === 'fake_cross_shot',
      );
      expect(withFake.some((r) => r.scoreRate > 0.4)).toBe(true);
    }
  });

  it('reports median level/time for average and good bots', () => {
    const samples = 80;
    const avgLevels: number[] = [];
    const avgTimes: number[] = [];
    const goodLevels: number[] = [];
    const goodTimes: number[] = [];

    for (let i = 0; i < samples; i += 1) {
      const avg = simulateRound('average', 5000 + i);
      const good = simulateRound('good', 8000 + i);
      avgLevels.push(avg.level);
      avgTimes.push(avg.playTimeMs);
      goodLevels.push(good.level);
      goodTimes.push(good.playTimeMs);
    }

    const avgLevelMed = median(avgLevels);
    const avgTimeMed = median(avgTimes);
    const goodLevelMed = median(goodLevels);
    const goodTimeMed = median(goodTimes);

    // eslint-disable-next-line no-console
    console.log(
      [
        'round medians (do not auto-tune CONFIG):',
        `  average bot → level ${avgLevelMed.toFixed(1)}, time ${(avgTimeMed / 1000).toFixed(1)}s`,
        `  good bot    → level ${goodLevelMed.toFixed(1)}, time ${(goodTimeMed / 1000).toFixed(1)}s`,
        '  target: average L4–5 in 2–3 min; good L7+',
      ].join('\n'),
    );

    // Soft sanity only — suggest CONFIG changes in the PR if far off, do not fail CI hard.
    expect(avgLevelMed).toBeGreaterThan(1);
    expect(goodLevelMed).toBeGreaterThanOrEqual(avgLevelMed);
  });
});
