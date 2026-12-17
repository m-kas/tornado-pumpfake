import { describe, expect, it } from 'vitest';
import {
  botDescription,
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
  it('prints strategy table, bot profiles, and full-round medians', () => {
    // eslint-disable-next-line no-console
    console.log(
      [
        '',
        '=== bot profiles ===',
        botDescription('average'),
        '',
        botDescription('good'),
        '',
        'note: strategy table resets each possession (no method memory).',
        'full-round bots stick to a favorite so PRZEJRZAŁ CIĘ! can fire;',
        'good bot switches favorite after each read, average does not.',
      ].join('\n'),
    );

    const rows = runStrategyBattery(LEVELS, STRATEGIES, N, 2026);
    // eslint-disable-next-line no-console
    console.log('\n=== strategy table (CONFIG) ===\n' + formatStrategyTable(rows) + '\n');

    const crossDrive = rows.filter((r) => r.strategy === 'cross_drive');
    // eslint-disable-next-line no-console
    console.log(
      'cross_drive rates: ' +
        crossDrive.map((r) => `L${r.level}=${(r.scoreRate * 100).toFixed(1)}%`).join(' '),
    );

    const samples = 40;
    const avgLevels: number[] = [];
    const avgTimes: number[] = [];
    const avgReads: number[] = [];
    const goodLevels: number[] = [];
    const goodTimes: number[] = [];
    const goodReads: number[] = [];

    for (let i = 0; i < samples; i += 1) {
      const avg = simulateRound('average', 5000 + i, 120);
      const good = simulateRound('good', 8000 + i, 120);
      avgLevels.push(avg.level);
      avgTimes.push(avg.playTimeMs);
      avgReads.push(avg.methodReads);
      goodLevels.push(good.level);
      goodTimes.push(good.playTimeMs);
      goodReads.push(good.methodReads);
    }

    // eslint-disable-next-line no-console
    console.log(
      [
        'round medians (favorite play repeated):',
        `  average bot → level ${median(avgLevels).toFixed(1)}, time ${(median(avgTimes) / 1000).toFixed(1)}s, PRZEJRZAŁ CIĘ! ${median(avgReads).toFixed(1)}/round`,
        `  good bot    → level ${median(goodLevels).toFixed(1)}, time ${(median(goodTimes) / 1000).toFixed(1)}s, PRZEJRZAŁ CIĘ! ${median(goodReads).toFixed(1)}/round`,
        '  target: average L4–5 in 2–3 min; good L7+',
      ].join('\n'),
    );

    // Sanity: contested heave stays weak on every level.
    const sample = runStrategyBattery(LEVELS, STRATEGIES, 100, 99);
    for (const level of LEVELS) {
      const imm = sample.find((r) => r.level === level && r.strategy === 'immediate_shot');
      expect(imm!.scoreRate).toBeLessThan(0.45);
    }
  });
});
