import { describe, expect, it } from 'vitest';
import {
  botDescription,
  formatStrategyTable,
  median,
  pctReachingLevel,
  runStrategyBattery,
  simulateRound,
  simulateStickyStrategy,
  type RoundBot,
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

const STICKY_STRATEGIES: StrategyName[] = [
  'immediate_shot',
  'cross_shot',
  'cross_drive',
  'double_cross_shot',
  'fake_drive',
  'fake_shot',
  'fake_cross_shot',
];

const LEVELS = [2, 3, 4, 5, 6];
const MEMORY_LEVELS = [3, 4, 5, 6];
const N = 400;
const BOTS: RoundBot[] = ['average', 'medium', 'good'];

describe('balance simulation', () => {
  it('prints strategy table, bot profiles, and full-round medians', () => {
    // eslint-disable-next-line no-console
    console.log(
      [
        '',
        '=== bot profiles ===',
        botDescription('average'),
        '',
        botDescription('medium'),
        '',
        botDescription('good'),
        '',
        'note: strategy table resets each possession (no method memory).',
        'sticky + full-round sims keep method memory across possessions.',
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

    // eslint-disable-next-line no-console
    console.log('\n=== sticky strategies (method memory on) ===');
    for (const level of MEMORY_LEVELS) {
      const parts: string[] = [];
      for (const strategy of STICKY_STRATEGIES) {
        const sticky = simulateStickyStrategy(level, strategy, 120, 3000 + level * 100 + strategy.length);
        parts.push(`${strategy}=${(sticky.scoreRate * 100).toFixed(1)}%`);
      }
      // eslint-disable-next-line no-console
      console.log(`L${level}: ${parts.join(' ')}`);
    }

    const samples = 40;
    const byBot: Record<RoundBot, number[]> = { average: [], medium: [], good: [] };
    const seeds: Record<RoundBot, number> = { average: 5000, medium: 6500, good: 8000 };

    for (const bot of BOTS) {
      for (let i = 0; i < samples; i += 1) {
        byBot[bot].push(simulateRound(bot, seeds[bot] + i, 120).level);
      }
    }

    // eslint-disable-next-line no-console
    console.log(
      [
        '',
        'round medians + % reaching L6:',
        ...BOTS.map((bot) => {
          const levels = byBot[bot];
          return `  ${bot.padEnd(7)} → level ${median(levels).toFixed(1)}, reach L6 ${(pctReachingLevel(levels, 6) * 100).toFixed(0)}%`;
        }),
        '  target: medium median 5–7; good median ≥7',
      ].join('\n'),
    );

    // Sanity: contested heave stays weak on every level (independent possessions).
    const sample = runStrategyBattery(LEVELS, STRATEGIES, 100, 99);
    for (const level of LEVELS) {
      const imm = sample.find((r) => r.level === level && r.strategy === 'immediate_shot');
      expect(imm!.scoreRate).toBeLessThan(0.45);
    }
  });

  it('guards sticky score rates and medium/good level targets', () => {
    for (const level of MEMORY_LEVELS) {
      for (const strategy of STICKY_STRATEGIES) {
        const sticky = simulateStickyStrategy(
          level,
          strategy,
          150,
          9000 + level * 1000 + strategy.length * 17,
        );
        expect(
          sticky.scoreRate,
          `sticky ${strategy} on L${level} should stay under 85% with method memory`,
        ).toBeLessThan(0.85);
      }
    }

    const mediumLevels: number[] = [];
    const goodLevels: number[] = [];
    for (let i = 0; i < 80; i += 1) {
      mediumLevels.push(simulateRound('medium', 6500 + i, 160).level);
      goodLevels.push(simulateRound('good', 8000 + i, 160).level);
    }
    const mediumMed = median(mediumLevels);
    expect(
      mediumMed,
      `medium bot median level should be 5–7 (got ${mediumMed})`,
    ).toBeGreaterThanOrEqual(5);
    expect(
      mediumMed,
      `medium bot median level should be 5–7 (got ${mediumMed})`,
    ).toBeLessThanOrEqual(7);
    expect(
      median(goodLevels),
      'good decision-tree bot should reach at least level 7 (median)',
    ).toBeGreaterThanOrEqual(7);
  });
});
