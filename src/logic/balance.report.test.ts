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
  'cross_drive',
  'double_cross_shot',
  'fake_drive',
  'fake_shot',
  'fake_cross_shot',
  'random',
];

const LEVELS = [2, 3, 4, 5, 6];
const N = 400;

describe('balance simulation', () => {
  it('reports score and OPEN rates for strategies on levels 2–6', () => {
    const rows = runStrategyBattery(LEVELS, STRATEGIES, N, 2026);
    // eslint-disable-next-line no-console
    console.log('\n' + formatStrategyTable(rows) + '\n');

    for (const level of LEVELS) {
      const imm = rows.find((r) => r.level === level && r.strategy === 'immediate_shot');
      expect(imm, `immediate_shot L${level}`).toBeTruthy();
      // Contested heave should stay weak once timing is real.
      expect(imm!.scoreRate).toBeLessThan(0.4);

      const withFake = rows.filter(
        (r) =>
          r.level === level &&
          (r.strategy === 'fake_drive' || r.strategy === 'fake_shot' || r.strategy === 'fake_cross_shot'),
      );
      expect(withFake.some((r) => r.scoreRate > 0.25)).toBe(true);
    }

    // Surface strategies that look broken (e.g. cross+drive always open).
    const hot = rows.filter((r) => r.scoreRate > 0.85);
    if (hot.length > 0) {
      // eslint-disable-next-line no-console
      console.log(
        'strategies above 85% (investigate, do not auto-tune CONFIG):\n' +
          hot.map((r) => `  L${r.level} ${r.strategy} ${(r.scoreRate * 100).toFixed(1)}% open=${(r.openShotRate * 100).toFixed(1)}%`).join('\n'),
      );
    }
  });

  it('reports median level/time for average and good bots', () => {
    const samples = 40;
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

    expect(avgLevelMed).toBeGreaterThan(1);
    expect(goodLevelMed).toBeGreaterThanOrEqual(avgLevelMed);
  });
});
