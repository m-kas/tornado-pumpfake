/**
 * Balance simulation driven by the same possession/run engine as GameScene.
 */

import { levelConfig } from '../config';
import { isOpen } from './defender';
import { createDualRng } from './dualRng';
import { DEFAULT_MODE, type GameMode } from './modes';
import {
  createRun,
  holdMsForZone,
  type PlayerInput,
  type Run,
  type RunEvent,
} from './possession';
import type { Rng } from './rng';
import type { MeterZone } from './shot';

function possessionMode(level: number): GameMode {
  return {
    ...DEFAULT_MODE,
    hasTutorLevel: false,
    startingLives: 99,
    makesToLevelUp: 999,
    levelTuning: () => levelConfig(level),
    isGameOver: () => false,
  };
}

export type StrategyName =
  | 'immediate_shot'
  | 'cross_shot'
  | 'cross_drive'
  | 'double_cross_shot'
  | 'fake_drive'
  | 'fake_shot'
  | 'fake_cross_shot'
  | 'random';

export type ZoneMix = { green: number; yellow: number; red: number };

export type BotTimings = {
  /** Think time before the first action of a possession. */
  firstDecisionMinMs: number;
  firstDecisionMaxMs: number;
  /** Gap before the finishing action of a planned combo. */
  comboLinkMinMs: number;
  comboLinkMaxMs: number;
};

const STRATEGY_ZONE_MIX: ZoneMix = { green: 0.6, yellow: 0.3, red: 0.1 };
const AVG_ZONE_MIX: ZoneMix = { green: 0.4, yellow: 0.4, red: 0.2 };
const GOOD_ZONE_MIX: ZoneMix = { green: 0.7, yellow: 0.2, red: 0.1 };

/** Strategy-battery links stay short so the table measures the play, not think time. */
const STRATEGY_LINK_MIN_MS = 40;
const STRATEGY_LINK_MAX_MS = 80;
const STRATEGY_FIRST_MIN_MS = 400;
const STRATEGY_FIRST_MAX_MS = 800;

export const AVG_BOT_TIMINGS: BotTimings = {
  firstDecisionMinMs: 400,
  firstDecisionMaxMs: 800,
  comboLinkMinMs: 150,
  comboLinkMaxMs: 350,
};

export const GOOD_BOT_TIMINGS: BotTimings = {
  firstDecisionMinMs: 300,
  firstDecisionMaxMs: 500,
  comboLinkMinMs: 100,
  comboLinkMaxMs: 250,
};

const AVG_FAVORITES: StrategyName[] = [
  'immediate_shot',
  'cross_shot',
  'cross_drive',
  'fake_drive',
  'fake_cross_shot',
];

const GOOD_FAVORITES: StrategyName[] = [
  'cross_shot',
  'cross_drive',
  'fake_drive',
  'fake_cross_shot',
  'double_cross_shot',
];

const STEP_MS = 16;

function pickZone(rng: Rng, mix: ZoneMix): MeterZone {
  const r = rng.next();
  if (r < mix.green) return 'green';
  if (r < mix.green + mix.yellow) return 'yellow';
  return 'red';
}

function firstDecisionDelay(rng: Rng, timings: BotTimings): number {
  return rng.int(timings.firstDecisionMinMs, timings.firstDecisionMaxMs);
}

function comboLinkDelay(rng: Rng, timings: BotTimings): number {
  return rng.int(timings.comboLinkMinMs, timings.comboLinkMaxMs);
}

export type PossessionOutcome = {
  scored: boolean;
  points: number;
  turnover: boolean;
  blocked: boolean;
  /** Shot attempts that were OPEN at release (null if possession ended without a shot). */
  shotWasOpen: boolean | null;
};

type ScriptStep =
  | { kind: 'wait'; ms: number }
  | { kind: 'tap'; input: Exclude<PlayerInput, 'shootStart' | 'shootRelease'> }
  | { kind: 'shoot'; zone: MeterZone };

function buildScript(
  strategy: StrategyName,
  rng: Rng,
  zoneMix: ZoneMix,
  timings: BotTimings,
): ScriptStep[] {
  const zone = pickZone(rng, zoneMix);
  const think = (): ScriptStep => ({ kind: 'wait', ms: firstDecisionDelay(rng, timings) });
  const link = (): ScriptStep => ({ kind: 'wait', ms: comboLinkDelay(rng, timings) });

  const pick = (): StrategyName => {
    if (strategy !== 'random') return strategy;
    const options: StrategyName[] = [
      'immediate_shot',
      'cross_shot',
      'cross_drive',
      'double_cross_shot',
      'fake_drive',
      'fake_shot',
      'fake_cross_shot',
    ];
    return options[rng.int(0, options.length - 1)]!;
  };

  const chosen = pick();
  switch (chosen) {
    case 'immediate_shot':
      return [think(), { kind: 'shoot', zone }];
    case 'cross_shot':
      return [think(), { kind: 'tap', input: 'crossover' }, link(), { kind: 'shoot', zone }];
    case 'cross_drive':
      return [think(), { kind: 'tap', input: 'crossover' }, link(), { kind: 'tap', input: 'drive' }];
    case 'double_cross_shot':
      return [
        think(),
        { kind: 'tap', input: 'crossover' },
        link(),
        { kind: 'tap', input: 'crossover' },
        link(),
        { kind: 'shoot', zone },
      ];
    case 'fake_drive':
      return [think(), { kind: 'tap', input: 'fake' }, link(), { kind: 'tap', input: 'drive' }];
    case 'fake_shot':
      return [think(), { kind: 'tap', input: 'fake' }, link(), { kind: 'shoot', zone }];
    case 'fake_cross_shot':
      return [
        think(),
        { kind: 'tap', input: 'fake' },
        link(),
        { kind: 'tap', input: 'crossover' },
        link(),
        { kind: 'shoot', zone },
      ];
    default:
      return [think(), { kind: 'shoot', zone }];
  }
}

function pump(run: Run, from: number, to: number, onEvent?: (e: RunEvent) => void): number {
  let t = from;
  while (t < to) {
    t = Math.min(to, t + STEP_MS);
    for (const e of run.advance(t)) onEvent?.(e);
  }
  return t;
}

function waitUntilIdle(run: Run, t: number, onEvent?: (e: RunEvent) => void): number {
  let guard = 0;
  while (guard < 20_000) {
    const phase = run.snapshot().phase;
    if (phase === 'idle' || phase === 'game_over') return t;
    if (phase === 'busy') {
      t = pump(run, t, run.snapshot().busyUntil, onEvent);
      continue;
    }
    // drive / flight / banner / restart / charging — step forward
    t = pump(run, t, t + STEP_MS, onEvent);
    guard += STEP_MS;
  }
  return t;
}

function playScript(
  run: Run,
  script: ScriptStep[],
  rng: Rng,
  t: number,
  onEvent?: (e: RunEvent) => void,
): { t: number; shotWasOpen: boolean | null } {
  let shotWasOpen: boolean | null = null;

  for (const step of script) {
    t = waitUntilIdle(run, t, onEvent);
    const snap = run.snapshot();
    if (snap.phase === 'game_over') break;

    if (step.kind === 'wait') {
      t = pump(run, t, t + step.ms, onEvent);
      continue;
    }

    if (step.kind === 'tap') {
      for (const e of run.input(step.input, t)) onEvent?.(e);
      t = waitUntilIdle(run, t, onEvent);
      continue;
    }

    const greenWidth = snap.greenWidth;
    const hold = holdMsForZone(step.zone, greenWidth, rng);
    for (const e of run.input('shootStart', t)) onEvent?.(e);
    const releaseAt = t + hold;
    t = pump(run, t, releaseAt, onEvent);
    shotWasOpen = isOpen(run.snapshot().defender, run.snapshot().playerSide);
    for (const e of run.input('shootRelease', releaseAt)) onEvent?.(e);
    t = waitUntilIdle(run, t, onEvent);
  }

  return { t, shotWasOpen };
}

/**
 * One possession on a fixed level using the shared run engine.
 * Locks the run at that level by restarting stats externally each call.
 */
export function simulatePossession(
  level: number,
  strategy: StrategyName,
  seed: number,
  zoneMix: ZoneMix = STRATEGY_ZONE_MIX,
): PossessionOutcome {
  const dual = createDualRng(seed);
  const run = createRun({
    mode: possessionMode(level),
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    seed,
  });

  let t = 0;
  for (const e of run.advance(0)) void e;

  const timings: BotTimings = {
    firstDecisionMinMs: STRATEGY_FIRST_MIN_MS,
    firstDecisionMaxMs: STRATEGY_FIRST_MAX_MS,
    comboLinkMinMs: STRATEGY_LINK_MIN_MS,
    comboLinkMaxMs: STRATEGY_LINK_MAX_MS,
  };
  const script = buildScript(strategy, dual.actionRng, zoneMix, timings);
  let scored = false;
  let points = 0;
  let turnover = false;
  let blocked = false;
  const startScore = run.snapshot().score;

  const onEvent = (e: RunEvent) => {
    if (e.type === 'blocked') blocked = true;
    if (e.type === 'turnover') turnover = true;
  };

  const played = playScript(run, script, dual.actionRng, t, onEvent);
  t = played.t;

  // Finish possession (flight / drive / restart)
  t = waitUntilIdle(run, t, onEvent);
  let guard = 0;
  while (run.snapshot().phase !== 'idle' && run.snapshot().phase !== 'game_over' && guard < 30_000) {
    t = pump(run, t, t + STEP_MS, onEvent);
    guard += STEP_MS;
  }

  const endScore = run.snapshot().score;
  points = endScore - startScore;
  scored = points > 0;

  return { scored, points, turnover, blocked, shotWasOpen: played.shotWasOpen };
}

export type StrategyStats = {
  strategy: StrategyName;
  level: number;
  possessions: number;
  scoreRate: number;
  openShotRate: number;
  avgPoints: number;
};

export function runStrategyBattery(
  levels: number[],
  strategies: StrategyName[],
  possessionsPerCell: number,
  seedBase = 1000,
): StrategyStats[] {
  const out: StrategyStats[] = [];
  for (const level of levels) {
    for (const strategy of strategies) {
      let scored = 0;
      let points = 0;
      let openShots = 0;
      let shotAttempts = 0;
      for (let i = 0; i < possessionsPerCell; i += 1) {
        const result = simulatePossession(
          level,
          strategy,
          seedBase + level * 10_000 + i * 17 + strategy.length * 3,
          STRATEGY_ZONE_MIX,
        );
        if (result.scored) scored += 1;
        points += result.points;
        if (result.shotWasOpen !== null) {
          shotAttempts += 1;
          if (result.shotWasOpen) openShots += 1;
        }
      }
      out.push({
        strategy,
        level,
        possessions: possessionsPerCell,
        scoreRate: scored / possessionsPerCell,
        openShotRate: shotAttempts > 0 ? openShots / shotAttempts : 0,
        avgPoints: points / possessionsPerCell,
      });
    }
  }
  return out;
}

export type RoundBot = 'average' | 'good';

export type RoundResult = {
  level: number;
  score: number;
  playTimeMs: number;
  /** How many times PRZEJRZAŁ CIĘ! fired during the round. */
  methodReads: number;
  favorite: StrategyName;
};

function pickFavorite(bot: RoundBot, rng: Rng): StrategyName {
  const pool = bot === 'good' ? GOOD_FAVORITES : AVG_FAVORITES;
  return pool[rng.int(0, pool.length - 1)]!;
}

export function botDescription(bot: RoundBot): string {
  if (bot === 'good') {
    return [
      'good bot:',
      '  zones: green 70% / yellow 20% / red 10%',
      '  first decision: 300–500 ms; combo finish: 100–250 ms',
      '  favorite pool: cross_shot, cross_drive, fake_drive, fake_cross_shot, double_cross_shot',
      '  repeats the favorite until PRZEJRZAŁ CIĘ!, then switches to a different favorite',
    ].join('\n');
  }
  return [
    'average bot:',
    '  zones: green 40% / yellow 40% / red 20%',
    '  first decision: 400–800 ms; combo finish: 150–350 ms',
    '  favorite pool: immediate_shot, cross_shot, cross_drive, fake_drive, fake_cross_shot',
    '  stubborn: keeps the same favorite even after PRZEJRZAŁ CIĘ!',
  ].join('\n');
}

function nextFavorite(bot: RoundBot, rng: Rng, current: StrategyName): StrategyName {
  const pool = bot === 'good' ? GOOD_FAVORITES : AVG_FAVORITES;
  const others = pool.filter((s) => s !== current);
  if (others.length === 0) return current;
  return others[rng.int(0, others.length - 1)]!;
}

export function simulateRound(bot: RoundBot, seed: number, maxPossessions = 120): RoundResult {
  const dual = createDualRng(seed);
  const zoneMix = bot === 'good' ? GOOD_ZONE_MIX : AVG_ZONE_MIX;
  const timings = bot === 'good' ? GOOD_BOT_TIMINGS : AVG_BOT_TIMINGS;
  let favorite = pickFavorite(bot, dual.actionRng);
  const startingFavorite = favorite;
  const run = createRun({
    mode: DEFAULT_MODE,
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    seed,
  });

  let t = 0;
  for (const e of run.advance(0)) void e;
  let possessions = 0;
  let methodReads = 0;

  const onEvent = (e: RunEvent) => {
    if (e.type === 'method_read') {
      methodReads += 1;
      // Good bot adapts after the read; average stays stubborn.
      if (bot === 'good') {
        favorite = nextFavorite(bot, dual.actionRng, favorite);
      }
    }
  };

  while (!run.snapshot().gameOver && possessions < maxPossessions) {
    const before = run.snapshot();
    t = waitUntilIdle(run, t, onEvent);
    if (run.snapshot().gameOver) break;

    possessions += 1;
    const script = buildScript(favorite, dual.actionRng, zoneMix, timings);
    const played = playScript(run, script, dual.actionRng, t, onEvent);
    t = played.t;

    // Drain until next idle or game over (flight, restart, banner).
    let guard = 0;
    while (!run.snapshot().gameOver && run.snapshot().phase !== 'idle' && guard < 60_000) {
      t = pump(run, t, t + STEP_MS, onEvent);
      guard += STEP_MS;
    }

    if (run.snapshot().phase === before.phase && guard >= 60_000) break;
  }

  const snap = run.snapshot();
  return {
    level: snap.level,
    score: snap.score,
    playTimeMs: snap.stats.playTimeMs,
    methodReads,
    favorite: startingFavorite,
  };
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[mid - 1]! + sorted[mid]!) / 2;
  return sorted[mid]!;
}

export function formatStrategyTable(rows: StrategyStats[]): string {
  const header = 'level\tstrategy\tscoreRate\topenShot%\tavgPts';
  const lines = rows.map(
    (r) =>
      `${r.level}\t${r.strategy}\t${(r.scoreRate * 100).toFixed(1)}%\t${(r.openShotRate * 100).toFixed(1)}%\t${r.avgPoints.toFixed(2)}`,
  );
  return [header, ...lines].join('\n');
}
