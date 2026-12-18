/**
 * Balance simulation driven by the same possession/run engine as GameScene.
 */

import { CONFIG, levelConfig, type DefenderProfile } from '../config';
import { isOpen, type DefenderSnapshot } from './defender';
import { createDualRng } from './dualRng';
import { DEFAULT_MODE, type GameMode } from './modes';
import {
  createRun,
  holdMsForZone,
  type PlayerInput,
  type Run,
  type RunEvent,
} from './possession';
import type { Side } from './possessionLog';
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
const GOOD_ZONE_MIX: ZoneMix = { green: 0.8, yellow: 0.15, red: 0.05 };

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

/** Good bot reacts to defender state in this window (not a scripted favorite). */
export const GOOD_REACT_MIN_MS = 150;
export const GOOD_REACT_MAX_MS = 250;
/** Medium bot: same decisions as good, slower react. */
export const MEDIUM_REACT_MIN_MS = 400;
export const MEDIUM_REACT_MAX_MS = 650;
/** Release jitter around the green-band centre (ms). */
export const MEDIUM_GREEN_JITTER_MS = 35;
/** Blunder before thinking: contested heave or drive into a set defender. */
export const MEDIUM_BLUNDER_CHANCE = 0.15;
/** Shoot only when OPEN will last at least this long after the react. */
const GOOD_OPEN_SHOT_MS = 450;

const AVG_FAVORITES: StrategyName[] = [
  'immediate_shot',
  'cross_shot',
  'cross_drive',
  'fake_drive',
  'fake_cross_shot',
];

const STEP_MS = 16;

type OpeningKind = 'fake' | 'crossover';
type FinishKind = 'shoot' | 'drive';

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

type TreeSkill = {
  reactMin: number;
  reactMax: number;
  /** Release near green centre (±jitter) instead of the zone mix. */
  greenCentreHold: boolean;
};

const GOOD_SKILL: TreeSkill = {
  reactMin: GOOD_REACT_MIN_MS,
  reactMax: GOOD_REACT_MAX_MS,
  greenCentreHold: false,
};

const MEDIUM_SKILL: TreeSkill = {
  reactMin: MEDIUM_REACT_MIN_MS,
  reactMax: MEDIUM_REACT_MAX_MS,
  greenCentreHold: true,
};

/** Active skill for the decision-tree bots (good / medium). */
let activeSkill: TreeSkill = GOOD_SKILL;

function reactDelay(rng: Rng): number {
  return rng.int(activeSkill.reactMin, activeSkill.reactMax);
}

/** Standard normal via Box–Muller (uses two rng draws). */
function sampleNormal(rng: Rng): number {
  const u1 = Math.max(Number.EPSILON, rng.next());
  const u2 = rng.next();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Hold targeting green centre with normal σ=jitterMs — make rate tracks greenWidth. */
export function holdMsNearGreenCenter(
  greenWidth: number,
  rng: Rng,
  jitterMs = MEDIUM_GREEN_JITTER_MS,
  meterMs = CONFIG.shotMeterMs,
): number {
  const mid = CONFIG.shotZones.greenStart + greenWidth / 2;
  const midMs = mid * meterMs;
  const jitter = sampleNormal(rng) * jitterMs;
  return Math.max(STEP_MS, Math.round(midMs + jitter));
}

function treeHoldMs(rng: Rng, greenWidth: number, zoneMix: ZoneMix): number {
  if (activeSkill.greenCentreHold) return holdMsNearGreenCenter(greenWidth, rng);
  return holdMsForZone(pickZone(rng, zoneMix), greenWidth, rng);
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

function openRemainingMs(def: DefenderSnapshot, playerSide: Side, now: number): number {
  if (!isOpen(def, playerSide)) return 0;
  if (!def.active) return Number.POSITIVE_INFINITY;
  if (def.state === 'GOTOWY') return Number.POSITIVE_INFINITY;
  if (!Number.isFinite(def.stateEndsAt)) return Number.POSITIVE_INFINITY;
  return Math.max(0, def.stateEndsAt - now);
}

function defenderNotMovedYet(def: DefenderSnapshot, now: number): boolean {
  return def.active && def.state === 'PRZESUWA_SIE' && now < def.slideStartsAt;
}

function pickOpening(
  scoredOpenings: OpeningKind[],
  rng: Rng,
  profile: DefenderProfile | null,
): OpeningKind {
  if (
    scoredOpenings.length >= 2 &&
    scoredOpenings[scoredOpenings.length - 1] === scoredOpenings[scoredOpenings.length - 2]
  ) {
    return scoredOpenings[scoredOpenings.length - 1] === 'fake' ? 'crossover' : 'fake';
  }
  // Fast defenders (reaction ≤ crossover anim): prefer fake to create an ankle/open look.
  if (profile && profile.reactionMs <= CONFIG.crossoverAnimMs + 20) {
    return rng.chance(0.7) ? 'fake' : 'crossover';
  }
  // Prefer crossover unless the last two makes already used it.
  return rng.chance(0.75) ? 'crossover' : 'fake';
}

function shootNow(
  run: Run,
  rng: Rng,
  zoneMix: ZoneMix,
  t: number,
  onEvent: ((e: RunEvent) => void) | undefined,
  opts: { allowContested: boolean; holdMs?: number },
): { t: number; done: boolean } {
  const snap = run.snapshot();
  const open = isOpen(snap.defender, snap.playerSide);
  // Default: never shoot a contested GOTOWY defender.
  if (!open && !opts.allowContested) {
    return { t, done: true };
  }
  const openLeft = openRemainingMs(snap.defender, snap.playerSide, t);
  let hold = opts.holdMs ?? treeHoldMs(rng, snap.greenWidth, zoneMix);
  // Release while still OPEN so the shot is not contested mid-meter.
  if (open && Number.isFinite(openLeft) && hold >= openLeft) {
    if (defenderNotMovedYet(snap.defender, t)) {
      for (const e of run.input('drive', t)) onEvent?.(e);
      return { t, done: true };
    }
    hold = Math.max(STEP_MS, openLeft - STEP_MS);
    if (hold >= openLeft) return { t, done: true };
  }
  for (const e of run.input('shootStart', t)) onEvent?.(e);
  const releaseAt = t + hold;
  t = pump(run, t, releaseAt, onEvent);
  for (const e of run.input('shootRelease', releaseAt)) onEvent?.(e);
  return { t, done: true };
}

function shootOpen(
  run: Run,
  rng: Rng,
  zoneMix: ZoneMix,
  t: number,
  onEvent?: (e: RunEvent) => void,
): { t: number; done: boolean } {
  return shootNow(run, rng, zoneMix, t, onEvent, { allowContested: false });
}

function shootContested(
  run: Run,
  rng: Rng,
  zoneMix: ZoneMix,
  t: number,
  onEvent?: (e: RunEvent) => void,
): { t: number; done: boolean } {
  return shootNow(run, rng, zoneMix, t, onEvent, { allowContested: true });
}

function driveNow(
  run: Run,
  t: number,
  onEvent?: (e: RunEvent) => void,
): { t: number; done: boolean } {
  for (const e of run.input('drive', t)) onEvent?.(e);
  return { t, done: true };
}

/**
 * After a crossover anim: decide finish from defender state (150–250 ms react,
 * clipped so free-drive / long-OPEN windows are not wasted).
 * Never double-crossovers; never shoots a standing GOTOWY contest unless recovering.
 */
function finishAfterCrossover(
  run: Run,
  rng: Rng,
  zoneMix: ZoneMix,
  t: number,
  onEvent?: (e: RunEvent) => void,
): { t: number; finish: FinishKind } {
  const snap0 = run.snapshot();
  const def0 = snap0.defender;
  const think = reactDelay(rng);

  if (def0.state === 'WYCHYLONY' || def0.state === 'ZACHWIANY' || def0.state === 'W_POWIETRZU') {
    t = pump(run, t, t + think, onEvent);
    driveNow(run, t, onEvent);
    return { t, finish: 'drive' };
  }

  const openLeft = openRemainingMs(def0, snap0.playerSide, t);
  const notMoved = defenderNotMovedYet(def0, t);

  // OPEN ≥450 ms → shot.
  if (openLeft >= GOOD_OPEN_SHOT_MS && isOpen(def0, snap0.playerSide)) {
    t = pump(run, t, t + Math.min(think, Math.max(0, openLeft - 360)), onEvent);
    const shot = shootOpen(run, rng, zoneMix, t, onEvent);
    return { t: shot.t, finish: 'shoot' };
  }

  // Not sliding yet → free drive.
  if (notMoved) {
    const freeLeft = Math.max(0, def0.slideStartsAt - t);
    t = pump(run, t, t + Math.min(think, Math.max(0, freeLeft - STEP_MS)), onEvent);
    driveNow(run, t, onEvent);
    return { t, finish: 'drive' };
  }

  // Still OPEN while sliding → drive (may be contested).
  if (isOpen(def0, snap0.playerSide)) {
    t = pump(run, t, t + Math.min(think, 80), onEvent);
    driveNow(run, t, onEvent);
    return { t, finish: 'drive' };
  }

  // Closed: fake once, then finish; contested shot beats CZAS!
  t = pump(run, t, t + think, onEvent);
  for (const e of run.input('fake', t)) onEvent?.(e);
  t = waitUntilIdle(run, t, onEvent);
  t = pump(run, t, t + reactDelay(rng), onEvent);
  const after = run.snapshot();
  if (
    after.defender.state === 'W_POWIETRZU' ||
    after.defender.state === 'WYCHYLONY' ||
    after.defender.state === 'ZACHWIANY'
  ) {
    driveNow(run, t, onEvent);
    return { t, finish: 'drive' };
  }
  if (isOpen(after.defender, after.playerSide)) {
    const shot = shootOpen(run, rng, zoneMix, t, onEvent);
    return { t: shot.t, finish: 'shoot' };
  }
  const shot = shootContested(run, rng, zoneMix, t, onEvent);
  return { t: shot.t, finish: 'shoot' };
}

/**
 * Start a crossover and finish it. When reaction is shorter than the crossover
 * anim, queue drive in the input-buffer window so the lay-up stays free
 * (“obrońca jeszcze nie ruszył → drive”).
 */
function crossoverAndFinish(
  run: Run,
  rng: Rng,
  zoneMix: ZoneMix,
  t: number,
  onEvent?: (e: RunEvent) => void,
): { t: number; finish: FinishKind } {
  const crossAt = t;
  for (const e of run.input('crossover', t)) onEvent?.(e);
  const mid = run.snapshot();
  const slideAt = mid.defender.slideStartsAt;
  const busyUntil = mid.busyUntil;

  // Reaction ends during the anim → buffer drive before the slide starts.
  if (
    mid.defender.state === 'PRZESUWA_SIE' &&
    Number.isFinite(slideAt) &&
    slideAt <= busyUntil &&
    slideAt > crossAt
  ) {
    const bufAt = Math.max(crossAt + STEP_MS, busyUntil - CONFIG.inputBufferMs + STEP_MS);
    if (bufAt < busyUntil && bufAt < slideAt) {
      t = pump(run, t, bufAt, onEvent);
      for (const e of run.input('drive', t)) onEvent?.(e);
      t = waitUntilIdle(run, t, onEvent);
      return { t, finish: 'drive' };
    }
  }

  t = waitUntilIdle(run, t, onEvent);
  return finishAfterCrossover(run, rng, zoneMix, t, onEvent);
}

function goodBotPossession(
  run: Run,
  rng: Rng,
  zoneMix: ZoneMix,
  t: number,
  scoredOpenings: OpeningKind[],
  onEvent?: (e: RunEvent) => void,
): { t: number; opening: OpeningKind | null; finish: FinishKind | null } {
  if (run.snapshot().phase !== 'idle') return { t, opening: null, finish: null };

  t = pump(run, t, t + reactDelay(rng), onEvent);
  let snap = run.snapshot();

  if (!snap.profile) {
    const shot = shootOpen(run, rng, zoneMix, t, onEvent);
    return { t: shot.t, opening: null, finish: 'shoot' };
  }

  // WYCHYLONY (and other free looks) → drive.
  if (
    snap.defender.state === 'WYCHYLONY' ||
    snap.defender.state === 'ZACHWIANY' ||
    snap.defender.state === 'W_POWIETRZU'
  ) {
    for (const e of run.input('drive', t)) onEvent?.(e);
    return { t, opening: null, finish: 'drive' };
  }

  const opening = pickOpening(scoredOpenings, rng, snap.profile);

  if (opening === 'fake') {
    for (const e of run.input('fake', t)) onEvent?.(e);
    t = waitUntilIdle(run, t, onEvent);
    t = pump(run, t, t + reactDelay(rng), onEvent);
    snap = run.snapshot();

    if (snap.defender.state === 'W_POWIETRZU') {
      // Bitten → ankle cross + shot, or sometimes shoot immediately.
      if (rng.chance(0.25)) {
        const shot = shootOpen(run, rng, zoneMix, t, onEvent);
        return { t: shot.t, opening: 'fake', finish: 'shoot' };
      }
      const fin = crossoverAndFinish(run, rng, zoneMix, t, onEvent);
      return { t: fin.t, opening: 'fake', finish: fin.finish };
    }

    // Not bitten → crossover (never double-cross).
    const fin = crossoverAndFinish(run, rng, zoneMix, t, onEvent);
    return { t: fin.t, opening: 'fake', finish: fin.finish };
  }

  // Crossover opening.
  const fin = crossoverAndFinish(run, rng, zoneMix, t, onEvent);
  return { t: fin.t, opening: 'crossover', finish: fin.finish };
}

export function simulateRound(bot: RoundBot, seed: number, maxPossessions = 120): RoundResult {
  const dual = createDualRng(seed);
  const treeBot = bot === 'good' || bot === 'medium';
  const zoneMix = bot === 'average' ? AVG_ZONE_MIX : GOOD_ZONE_MIX;
  const favorite = bot === 'average' ? pickFavorite(dual.actionRng) : null;
  activeSkill = bot === 'medium' ? MEDIUM_SKILL : GOOD_SKILL;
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
            const shot = shootContested(run, dual.actionRng, zoneMix, t, onEvent);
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

  activeSkill = GOOD_SKILL;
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
