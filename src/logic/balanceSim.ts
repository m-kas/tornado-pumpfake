/**
 * Balance simulation driven by the same possession/run engine as GameScene.
 */

import { levelConfig, type LevelTuning } from '../config';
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

/** Compare CONFIG as-shipped vs candidate L2/L3 tuning (does not mutate CONFIG). */
export type BalanceVariant = 'current' | 'tuned';

export function levelTuningForVariant(level: number, variant: BalanceVariant): LevelTuning {
  const base = levelConfig(level);
  if (variant === 'current') return base;
  if (level === 2 && base.defender) {
    return { ...base, defender: { ...base.defender, blockChance: 0.35 } };
  }
  if (level === 3 && base.defender) {
    return {
      ...base,
      defender: { ...base.defender, reactionMs: 550, blockChance: 0.5 },
    };
  }
  return base;
}

function modeForVariant(variant: BalanceVariant): GameMode {
  return {
    ...DEFAULT_MODE,
    levelTuning: (n: number) => levelTuningForVariant(n, variant),
  };
}

function possessionMode(level: number, variant: BalanceVariant): GameMode {
  return {
    ...DEFAULT_MODE,
    hasTutorLevel: false,
    startingLives: 99,
    makesToLevelUp: 999,
    levelTuning: () => levelTuningForVariant(level, variant),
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

const STRATEGY_ZONE_MIX: ZoneMix = { green: 0.6, yellow: 0.3, red: 0.1 };
const AVG_ZONE_MIX: ZoneMix = { green: 0.4, yellow: 0.4, red: 0.2 };
const GOOD_ZONE_MIX: ZoneMix = { green: 0.7, yellow: 0.2, red: 0.1 };

const DECISION_MIN_MS = 400;
const DECISION_MAX_MS = 800;
const STEP_MS = 16;

function pickZone(rng: Rng, mix: ZoneMix): MeterZone {
  const r = rng.next();
  if (r < mix.green) return 'green';
  if (r < mix.green + mix.yellow) return 'yellow';
  return 'red';
}

function decisionDelay(rng: Rng): number {
  return rng.int(DECISION_MIN_MS, DECISION_MAX_MS);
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
): ScriptStep[] {
  const zone = pickZone(rng, zoneMix);
  /** First decision of the possession. */
  const think = (): ScriptStep => ({ kind: 'wait', ms: decisionDelay(rng) });
  /**
   * Gap inside a scripted combo after an anim ends.
   * Short on purpose: measures the play itself, not a slow second decision.
   * Full-round bots still use 400–800 ms between decisions.
   */
  const link = (): ScriptStep => ({ kind: 'wait', ms: rng.int(40, 80) });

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

/**
 * One possession on a fixed level using the shared run engine.
 * Locks the run at that level by restarting stats externally each call.
 */
export function simulatePossession(
  level: number,
  strategy: StrategyName,
  seed: number,
  zoneMix: ZoneMix = STRATEGY_ZONE_MIX,
  variant: BalanceVariant = 'current',
): PossessionOutcome {
  const dual = createDualRng(seed);
  const run = createRun({
    mode: possessionMode(level, variant),
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    seed,
  });

  let t = 0;
  for (const e of run.advance(0)) void e;

  const script = buildScript(strategy, dual.actionRng, zoneMix);
  let shotWasOpen: boolean | null = null;
  let scored = false;
  let points = 0;
  let turnover = false;
  let blocked = false;
  const startScore = run.snapshot().score;

  const onEvent = (e: RunEvent) => {
    if (e.type === 'blocked') blocked = true;
    if (e.type === 'turnover') turnover = true;
  };

  for (const step of script) {
    t = waitUntilIdle(run, t, onEvent);
    const snap = run.snapshot();
    if (snap.phase === 'game_over') break;

    if (step.kind === 'wait') {
      t = pump(run, t, t + step.ms, onEvent);
      continue;
    }

    if (step.kind === 'tap') {
      for (const e of run.input(step.input, t)) onEvent(e);
      t = waitUntilIdle(run, t, onEvent);
      continue;
    }

    // shoot
    const greenWidth = snap.greenWidth;
    const hold = holdMsForZone(step.zone, greenWidth, dual.actionRng);
    for (const e of run.input('shootStart', t)) onEvent(e);
    const releaseAt = t + hold;
    t = pump(run, t, releaseAt, onEvent);
    shotWasOpen = isOpen(run.snapshot().defender, run.snapshot().playerSide);
    for (const e of run.input('shootRelease', releaseAt)) onEvent(e);
    t = waitUntilIdle(run, t, onEvent);
  }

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

  return { scored, points, turnover, blocked, shotWasOpen };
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
  variant: BalanceVariant = 'current',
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
          variant,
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
};

function linkDelay(rng: Rng): number {
  return rng.int(40, 80);
}

function finishWhileOpen(
  run: Run,
  rng: Rng,
  zoneMix: ZoneMix,
  t: number,
): { t: number; done: boolean } {
  t = pump(run, t, t + linkDelay(rng));
  const s = run.snapshot();
  if (!isOpen(s.defender, s.playerSide)) {
    return shootNow(run, rng, zoneMix, t);
  }
  // Prefer drive into the slide / lean window — matches the strong cross+drive line.
  if (s.defender.state === 'PRZESUWA_SIE' || s.defender.state === 'WYCHYLONY' || s.defender.state === 'W_POWIETRZU') {
    for (const e of run.input('drive', t)) void e;
    return { t, done: true };
  }
  return shootNow(run, rng, zoneMix, t);
}

function goodBotStep(run: Run, rng: Rng, zoneMix: ZoneMix, t: number): { t: number; done: boolean } {
  const snap = run.snapshot();
  if (snap.phase !== 'idle') return { t, done: false };

  t = pump(run, t, t + decisionDelay(rng));

  const s = run.snapshot();
  const open = isOpen(s.defender, s.playerSide);
  const state = s.defender.state;

  if (!s.profile) {
    return shootNow(run, rng, zoneMix, t);
  }

  if (state === 'WYCHYLONY' || state === 'ZACHWIANY' || state === 'W_POWIETRZU') {
    for (const e of run.input('drive', t)) void e;
    return { t, done: true };
  }

  if (!open) {
    if (rng.chance(0.55)) {
      for (const e of run.input('fake', t)) void e;
      t = waitUntilIdle(run, t);
      if (run.snapshot().defender.state === 'W_POWIETRZU') {
        t = pump(run, t, t + linkDelay(rng));
        for (const e of run.input('crossover', t)) void e;
        t = waitUntilIdle(run, t);
        return finishWhileOpen(run, rng, zoneMix, t);
      }
      t = pump(run, t, t + linkDelay(rng));
      for (const e of run.input('crossover', t)) void e;
      t = waitUntilIdle(run, t);
      return finishWhileOpen(run, rng, zoneMix, t);
    }
    for (const e of run.input('crossover', t)) void e;
    t = waitUntilIdle(run, t);
    return finishWhileOpen(run, rng, zoneMix, t);
  }

  return shootNow(run, rng, zoneMix, t);
}

function shootNow(
  run: Run,
  rng: Rng,
  zoneMix: ZoneMix,
  t: number,
): { t: number; done: boolean } {
  const zone = pickZone(rng, zoneMix);
  const hold = holdMsForZone(zone, run.snapshot().greenWidth, rng);
  for (const e of run.input('shootStart', t)) void e;
  const releaseAt = t + hold;
  t = pump(run, t, releaseAt);
  for (const e of run.input('shootRelease', releaseAt)) void e;
  return { t, done: true };
}

function averageBotStep(run: Run, rng: Rng, zoneMix: ZoneMix, t: number): { t: number; done: boolean } {
  if (run.snapshot().phase !== 'idle') return { t, done: false };
  t = pump(run, t, t + decisionDelay(rng));
  const roll = rng.next();
  if (roll < 0.3) return shootNow(run, rng, zoneMix, t);
  if (roll < 0.55) {
    for (const e of run.input('crossover', t)) void e;
    t = waitUntilIdle(run, t);
    t = pump(run, t, t + decisionDelay(rng));
    return shootNow(run, rng, zoneMix, t);
  }
  if (roll < 0.7) {
    for (const e of run.input('crossover', t)) void e;
    t = waitUntilIdle(run, t);
    t = pump(run, t, t + decisionDelay(rng));
    for (const e of run.input('drive', t)) void e;
    return { t, done: true };
  }
  if (roll < 0.85) {
    for (const e of run.input('fake', t)) void e;
    t = waitUntilIdle(run, t);
    t = pump(run, t, t + decisionDelay(rng));
    for (const e of run.input('drive', t)) void e;
    return { t, done: true };
  }
  for (const e of run.input('fake', t)) void e;
  t = waitUntilIdle(run, t);
  t = pump(run, t, t + decisionDelay(rng));
  for (const e of run.input('crossover', t)) void e;
  t = waitUntilIdle(run, t);
  t = pump(run, t, t + decisionDelay(rng));
  return shootNow(run, rng, zoneMix, t);
}

export function simulateRound(
  bot: RoundBot,
  seed: number,
  maxPossessions = 120,
  variant: BalanceVariant = 'current',
): RoundResult {
  const dual = createDualRng(seed);
  const zoneMix = bot === 'good' ? GOOD_ZONE_MIX : AVG_ZONE_MIX;
  const run = createRun({
    mode: modeForVariant(variant),
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    seed,
  });

  let t = 0;
  for (const e of run.advance(0)) void e;
  let possessions = 0;
  let lastLevel = 1;

  while (!run.snapshot().gameOver && possessions < maxPossessions) {
    const before = run.snapshot();
    // Wait for idle tip-off of a new possession.
    t = waitUntilIdle(run, t);
    if (run.snapshot().gameOver) break;

    possessions += 1;
    if (bot === 'good') {
      const step = goodBotStep(run, dual.actionRng, zoneMix, t);
      t = step.t;
    } else {
      const step = averageBotStep(run, dual.actionRng, zoneMix, t);
      t = step.t;
    }

    // Drain until next idle or game over (flight, restart, banner).
    let guard = 0;
    while (
      !run.snapshot().gameOver &&
      run.snapshot().phase !== 'idle' &&
      guard < 60_000
    ) {
      t = pump(run, t, t + STEP_MS);
      guard += STEP_MS;
    }

    lastLevel = run.snapshot().level;
    // Detect stuck
    if (run.snapshot().phase === before.phase && guard >= 60_000) break;
  }

  const snap = run.snapshot();
  return {
    level: snap.level,
    score: snap.score,
    playTimeMs: snap.stats.playTimeMs,
  };
  void lastLevel;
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
