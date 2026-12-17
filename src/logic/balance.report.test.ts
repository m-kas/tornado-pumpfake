import { describe, expect, it } from 'vitest';
import {
  formatStrategyTable,
  median,
  runStrategyBattery,
  simulateRound,
  type BalanceVariant,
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

function reportVariant(variant: BalanceVariant): void {
  const rows = runStrategyBattery(LEVELS, STRATEGIES, N, 2026, variant);
  // eslint-disable-next-line no-console
  console.log(`\n=== variant: ${variant} ===\n` + formatStrategyTable(rows) + '\n');

  const crossDrive = rows.filter((r) => r.strategy === 'cross_drive');
  // eslint-disable-next-line no-console
  console.log(
    'cross_drive rates: ' +
      crossDrive.map((r) => `L${r.level}=${(r.scoreRate * 100).toFixed(1)}%`).join(' '),
  );

  const samples = 40;
  const avgLevels: number[] = [];
  const avgTimes: number[] = [];
  const goodLevels: number[] = [];
  const goodTimes: number[] = [];

  for (let i = 0; i < samples; i += 1) {
    const avg = simulateRound('average', 5000 + i, 120, variant);
    const good = simulateRound('good', 8000 + i, 120, variant);
    avgLevels.push(avg.level);
    avgTimes.push(avg.playTimeMs);
    goodLevels.push(good.level);
    goodTimes.push(good.playTimeMs);
  }

  // eslint-disable-next-line no-console
  console.log(
    [
      `round medians (${variant}):`,
      `  average bot → level ${median(avgLevels).toFixed(1)}, time ${(median(avgTimes) / 1000).toFixed(1)}s`,
      `  good bot    → level ${median(goodLevels).toFixed(1)}, time ${(median(goodTimes) / 1000).toFixed(1)}s`,
      '  target: average L4–5 in 2–3 min; good L7+',
    ].join('\n'),
  );
}

describe('balance simulation', () => {
  it('compares current CONFIG vs tuned L2/L3 candidate (no permanent CONFIG change)', () => {
    reportVariant('current');
    reportVariant('tuned');

    // Sanity on current: contested heave stays weak; fake lines still score sometimes.
    const current = runStrategyBattery(LEVELS, STRATEGIES, 100, 99, 'current');
    for (const level of LEVELS) {
      const imm = current.find((r) => r.level === level && r.strategy === 'immediate_shot');
      expect(imm!.scoreRate).toBeLessThan(0.45);
    }
  });
});
