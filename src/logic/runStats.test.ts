import { describe, expect, it } from 'vitest';
import {
  buildDebugReport,
  createRunStats,
  favouritePlay,
  noteAction,
  recordClockExpiry,
  recordShot,
  recordTurnover,
  rivalryCardLine,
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

  it('splits the rivalry line and writes one copy of seed, player and actions', () => {
    const stats = createRunStats(36);
    stats.vs['jakub-k33'] = { points: 9, blocks: 0, turnovers: 0 };
    stats.vs['maksymilian-c99'] = { points: 3, blocks: 2, turnovers: 1 };
    noteAction(stats, 120, 'crossover');
    noteAction(stats, 400, 'shoot', 480);
    const fact = rivalryFact(stats.vs, () => '#99 MAKSYMILIAN C.');
    expect(fact).toBe('Najczęściej blokował cię:\n#99 MAKSYMILIAN C.');
    expect(rivalryCardLine(stats.vs, {}, () => '#99 MAKSYMILIAN C.')).toBe(fact);
    expect(rivalryCardLine({}, stats.vs, () => '#11 JAN K.')).toBe(
      'Od początku najczęściej blokował cię:\n#11 JAN K.',
    );
    expect(
      rivalryCardLine(
        { a: { points: 2, blocks: 0, turnovers: 0 } },
        { b: { points: 0, blocks: 9, turnovers: 0 } },
        (id) => id,
      ),
    ).toBe('Najwięcej punktów na:\na');
    expect(
      rivalryCardLine({}, { b: { points: 4, blocks: 0, turnovers: 0 } }, () => '#7 KUBA'),
    ).toBe('Od początku najwięcej punktów na:\n#7 KUBA');

    const card = [
      'Poziom 6',
      'Skuteczność 40%',
      'Najdłuższa seria 4',
      'Ulubione: Fake + cross + rzut',
      ...(fact?.split('\n') ?? []),
      'Rekord #99 MAKSYMILIAN C. 87',
      'Urządzenie 87',
      '2026-12-17 · #10',
    ];
    expect(card).toContain('Najczęściej blokował cię:');
    expect(card).toContain('#99 MAKSYMILIAN C.');
    expect(card).toContain('Rekord #99 MAKSYMILIAN C. 87');

    const report = JSON.parse(
      buildDebugReport({
        seed: 36,
        level: 4,
        score: 12,
        stats,
        playerId: 'maksymilian-c99',
        modeId: 'classic',
        version: 'abc1234',
        defenders: ['leon-k7', 'jakub-b28'],
        endAt: 1800,
        log: '3cC.2aS.bR',
        rulesVersion: 'dev',
      }),
    ) as {
      kod: string;
      seed: number;
      playerId: string;
      modeId: string;
      version: string;
      defenders: string[];
      endAt: number;
      log: string;
      rulesVersion: string;
      journal?: unknown;
      stats: { seed?: number; actions: Array<{ at: number; action: string; holdMs?: number }> };
    };
    expect(report.playerId).toBe('maksymilian-c99');
    expect(report.modeId).toBe('classic');
    expect(report.version).toBe('abc1234');
    expect(report.defenders).toEqual(['leon-k7', 'jakub-b28']);
    expect(report.endAt).toBe(1800);
    expect(report.log).toBe('3cC.2aS.bR');
    expect(report.rulesVersion).toBe('dev');
    expect(report.kod).toBe('10');
    expect(report.seed).toBe(36);
    expect(report.journal).toBeUndefined();
    expect(report.stats.seed).toBeUndefined();
    expect(report.stats.actions).toEqual([
      { at: 120, action: 'crossover' },
      { at: 400, action: 'shoot', holdMs: 480 },
    ]);
    const seedKeys = JSON.stringify(report).match(/"seed"/g) ?? [];
    expect(seedKeys).toHaveLength(1);
  });
});
