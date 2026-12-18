/**
 * Balance simulation driven by the same possession/run engine as GameScene.
 */

import { levelConfig } from '../config';
import { isOpen } from './defender';
import { createDualRng } from './dualRng';
import {
  GOOD_REACT_MAX_MS,
  GOOD_REACT_MIN_MS,
  GOOD_SKILL,
  GOOD_ZONE_MIX,
  MEDIUM_GREEN_JITTER_MS,
  MEDIUM_REACT_MAX_MS,
  MEDIUM_REACT_MIN_MS,
  MEDIUM_SKILL,
  goodBotPossession,
  goodBotShootContested,
  holdMsNearGreenCenter,
  setActiveTreeSkill,
  type OpeningKind,
  type ZoneMix as GoodBotZoneMix,
} from './goodBot';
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

export type ZoneMix = GoodBotZoneMix;
export {
  GOOD_REACT_MAX_MS,
  GOOD_REACT_MIN_MS,
  GOOD_ZONE_MIX,
  MEDIUM_GREEN_JITTER_MS,
  MEDIUM_REACT_MAX_MS,
  MEDIUM_REACT_MIN_MS,
  holdMsNearGreenCenter,
};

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

/** Blunder before thinking: contested heave or drive into a set defender. */
export const MEDIUM_BLUNDER_CHANCE = 0.15;

const AVG_FAVORITES: StrategyName[] = [
  'immediate_shot',
  'cross_shot',
  'cross_drive',
  'fake_drive',
  'fake_cross_shot',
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
    if (phase === 'banner') {
      for (const e of run.dismissBanner(t)) onEvent?.(e);
      continue;
    }
    if (phase === 'busy') {
      t = pump(run, t, run.snapshot().busyUntil, onEvent);
      continue;
    }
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
  let turnover = false;
  let blocked = false;
  const startScore = run.snapshot().score;

  const onEvent = (e: RunEvent) => {
    if (e.type === 'blocked') blocked = true;
    if (e.type === 'turnover') turnover = true;
  };

  const played = playScript(run, script, dual.actionRng, t, onEvent);
  t = played.t;

  t = waitUntilIdle(run, t, onEvent);
  let guard = 0;
  while (run.snapshot().phase !== 'idle' && run.snapshot().phase !== 'game_over' && guard < 30_000) {
    t = pump(run, t, t + STEP_MS, onEvent);
    guard += STEP_MS;
  }

  const endScore = run.snapshot().score;
  const points = endScore - startScore;
  return {
    scored: points > 0,
    points,
    turnover,
    blocked,
    shotWasOpen: played.shotWasOpen,
  };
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

/**
 * Repeat one strategy across many possessions in a single run so method memory applies.
 */
export function simulateStickyStrategy(
  level: number,
  strategy: StrategyName,
  possessions: number,
  seed: number,
): { scoreRate: number; methodReads: number; possessions: number } {
  const dual = createDualRng(seed);
  const timings: BotTimings = {
    firstDecisionMinMs: STRATEGY_FIRST_MIN_MS,
    firstDecisionMaxMs: STRATEGY_FIRST_MAX_MS,
    comboLinkMinMs: STRATEGY_LINK_MIN_MS,
    comboLinkMaxMs: STRATEGY_LINK_MAX_MS,
  };
  const run = createRun({
    mode: possessionMode(level),
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    seed,
  });

  let t = 0;
  for (const e of run.advance(0)) void e;
  let scored = 0;
  let played = 0;
  let methodReads = 0;

  const onEvent = (e: RunEvent) => {
    if (e.type === 'method_read') methodReads += 1;
  };

  while (played < possessions && !run.snapshot().gameOver) {
    t = waitUntilIdle(run, t, onEvent);
    if (run.snapshot().gameOver) break;

    const startScore = run.snapshot().score;
    const script = buildScript(strategy, dual.actionRng, STRATEGY_ZONE_MIX, timings);
    const step = playScript(run, script, dual.actionRng, t, onEvent);
    t = step.t;

    let guard = 0;
    while (
      !run.snapshot().gameOver &&
      run.snapshot().phase !== 'idle' &&
      guard < 60_000
    ) {
      t = pump(run, t, t + STEP_MS, onEvent);
      guard += STEP_MS;
    }

    played += 1;
    if (run.snapshot().score > startScore) scored += 1;
  }

  return {
    scoreRate: played > 0 ? scored / played : 0,
    methodReads,
    possessions: played,
  };
}

export type RoundBot = 'average' | 'medium' | 'good';

export type RoundResult = {
  level: number;
  score: number;
  playTimeMs: number;
  /** How many times PRZEJRZAŁ CIĘ! fired during the round. */
  methodReads: number;
  /** Average bot's starting favorite; tree bots use a decision tree. */
  style: StrategyName | 'decision_tree';
};

function pickFavorite(rng: Rng): StrategyName {
  return AVG_FAVORITES[rng.int(0, AVG_FAVORITES.length - 1)]!;
}

export function botDescription(bot: RoundBot): string {
  if (bot === 'good') {
    return [
      'good bot:',
      '  zones: green 80% / yellow 15% / red 5%',
      '  reacts to defender state in 150–250 ms (decision tree, not favorites)',
      '  WYCHYLONY → drive; else open with fake/crossover (avoid 2× same scorer)',
      '  after fake: bitten → ankle cross+shot or shot; else crossover',
      '  after crossover: OPEN≥450ms → shot; not sliding yet → drive; else fake',
      '  never shoots a GOTOWY defender; never double-crossovers',
    ].join('\n');
  }
  if (bot === 'medium') {
    return [
      'medium bot:',
      '  same decision tree as good',
      '  reacts in 400–650 ms; release N(0, σ=35 ms) around green centre (tracks greenWidth)',
      '  15% possessions: contested heave or drive into a set defender before thinking',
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

export function simulateRound(bot: RoundBot, seed: number, maxPossessions = 120): RoundResult {
  const dual = createDualRng(seed);
  const treeBot = bot === 'good' || bot === 'medium';
  const zoneMix = bot === 'average' ? AVG_ZONE_MIX : GOOD_ZONE_MIX;
  const favorite = bot === 'average' ? pickFavorite(dual.actionRng) : null;
  setActiveTreeSkill(bot === 'medium' ? MEDIUM_SKILL : GOOD_SKILL);
  const scoredOpenings: OpeningKind[] = [];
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

  let forceOtherOpening: OpeningKind | null = null;

  const onEvent = (e: RunEvent) => {
    if (e.type === 'method_read') {
      methodReads += 1;
      // After PRZEJRZAŁ CIĘ!, prefer the other opening next possession.
      if (treeBot && scoredOpenings.length > 0) {
        const last = scoredOpenings[scoredOpenings.length - 1]!;
        forceOtherOpening = last === 'fake' ? 'crossover' : 'fake';
      }
    }
  };

  while (!run.snapshot().gameOver && possessions < maxPossessions) {
    const before = run.snapshot();
    t = waitUntilIdle(run, t, onEvent);
    if (run.snapshot().gameOver) break;

    possessions += 1;
    const startScore = run.snapshot().score;
    let usedOpening: OpeningKind | null = null;

    if (treeBot) {
      // Medium: occasional panic before the decision tree thinks.
      if (bot === 'medium' && dual.actionRng.chance(MEDIUM_BLUNDER_CHANCE)) {
        const snap = run.snapshot();
        if (snap.phase === 'idle' && snap.profile) {
          if (dual.actionRng.chance(0.5)) {
            const shot = goodBotShootContested(run, dual.actionRng, zoneMix, t, onEvent);
            t = shot.t;
          } else {
            for (const e of run.input('drive', t)) onEvent(e);
          }
        }
      } else {
        const openings =
          forceOtherOpening !== null
            ? forceOtherOpening === 'fake'
              ? (['crossover', 'crossover'] as OpeningKind[])
              : (['fake', 'fake'] as OpeningKind[])
            : scoredOpenings;
        forceOtherOpening = null;
        const step = goodBotPossession(run, dual.actionRng, zoneMix, t, openings, onEvent);
        t = step.t;
        usedOpening = step.opening;
      }
    } else {
      const script = buildScript(favorite!, dual.actionRng, zoneMix, AVG_BOT_TIMINGS);
      const played = playScript(run, script, dual.actionRng, t, onEvent);
      t = played.t;
    }

    let guard = 0;
    while (!run.snapshot().gameOver && run.snapshot().phase !== 'idle' && guard < 60_000) {
      t = pump(run, t, t + STEP_MS, onEvent);
      guard += STEP_MS;
    }

    if (treeBot && usedOpening && run.snapshot().score > startScore) {
      scoredOpenings.push(usedOpening);
      if (scoredOpenings.length > 4) scoredOpenings.shift();
    }

    if (run.snapshot().phase === before.phase && guard >= 60_000) break;
  }

  setActiveTreeSkill(GOOD_SKILL);
  const snap = run.snapshot();
  return {
    level: snap.level,
    score: snap.score,
    playTimeMs: snap.stats.playTimeMs,
    methodReads,
    style: treeBot ? 'decision_tree' : favorite!,
  };
}

/** Share of samples whose level is ≥ target. */
export function pctReachingLevel(levels: number[], target: number): number {
  if (levels.length === 0) return 0;
  return levels.filter((level) => level >= target).length / levels.length;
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
