/**
 * Shared good/medium decision tree used by balanceSim and the title demo.
 * Pure logic — no Phaser.
 */

import { CONFIG, type DefenderProfile } from '../config';
import { isOpen, type DefenderSnapshot } from './defender';
import { holdMsForZone, type Run, type RunEvent } from './possession';
import type { Side } from './possessionLog';
import type { Rng } from './rng';
import type { MeterZone } from './shot';

export type OpeningKind = 'fake' | 'crossover';
export type FinishKind = 'shoot' | 'drive';

export type ZoneMix = { green: number; yellow: number; red: number };

export const GOOD_ZONE_MIX: ZoneMix = { green: 0.8, yellow: 0.15, red: 0.05 };

export const GOOD_REACT_MIN_MS = 150;
export const GOOD_REACT_MAX_MS = 250;
export const MEDIUM_REACT_MIN_MS = 400;
export const MEDIUM_REACT_MAX_MS = 650;
export const MEDIUM_GREEN_JITTER_MS = 35;

const GOOD_OPEN_SHOT_MS = 450;
const STEP_MS = 16;

export type TreeSkill = {
  reactMin: number;
  reactMax: number;
  /** Release near green centre (±jitter) instead of the zone mix. */
  greenCentreHold: boolean;
};

export const GOOD_SKILL: TreeSkill = {
  reactMin: GOOD_REACT_MIN_MS,
  reactMax: GOOD_REACT_MAX_MS,
  greenCentreHold: false,
};

export const MEDIUM_SKILL: TreeSkill = {
  reactMin: MEDIUM_REACT_MIN_MS,
  reactMax: MEDIUM_REACT_MAX_MS,
  greenCentreHold: true,
};

/** Active skill for decision-tree bots (good / medium). */
let activeSkill: TreeSkill = GOOD_SKILL;

export function setActiveTreeSkill(skill: TreeSkill): void {
  activeSkill = skill;
}

export function getActiveTreeSkill(): TreeSkill {
  return activeSkill;
}

function reactDelay(rng: Rng): number {
  return rng.int(activeSkill.reactMin, activeSkill.reactMax);
}

function pickZone(rng: Rng, mix: ZoneMix): MeterZone {
  const r = rng.next();
  if (r < mix.green) return 'green';
  if (r < mix.green + mix.yellow) return 'yellow';
  return 'red';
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

export function pickOpening(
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
  if (profile && profile.reactionMs <= CONFIG.crossoverAnimMs + 20) {
    return rng.chance(0.7) ? 'fake' : 'crossover';
  }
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
  if (!open && !opts.allowContested) {
    return { t, done: true };
  }
  const openLeft = openRemainingMs(snap.defender, snap.playerSide, t);
  let hold = opts.holdMs ?? treeHoldMs(rng, snap.greenWidth, zoneMix);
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

  if (openLeft >= GOOD_OPEN_SHOT_MS && isOpen(def0, snap0.playerSide)) {
    t = pump(run, t, t + Math.min(think, Math.max(0, openLeft - 360)), onEvent);
    const shot = shootOpen(run, rng, zoneMix, t, onEvent);
    return { t: shot.t, finish: 'shoot' };
  }

  if (notMoved) {
    const freeLeft = Math.max(0, def0.slideStartsAt - t);
    t = pump(run, t, t + Math.min(think, Math.max(0, freeLeft - STEP_MS)), onEvent);
    driveNow(run, t, onEvent);
    return { t, finish: 'drive' };
  }

  if (isOpen(def0, snap0.playerSide)) {
    t = pump(run, t, t + Math.min(think, 80), onEvent);
    driveNow(run, t, onEvent);
    return { t, finish: 'drive' };
  }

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

/**
 * One possession of the good/medium decision tree (shared by balanceSim + demo seed tests).
 */
export function goodBotPossession(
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
      if (rng.chance(0.25)) {
        const shot = shootOpen(run, rng, zoneMix, t, onEvent);
        return { t: shot.t, opening: 'fake', finish: 'shoot' };
      }
      const fin = crossoverAndFinish(run, rng, zoneMix, t, onEvent);
      return { t: fin.t, opening: 'fake', finish: fin.finish };
    }

    const fin = crossoverAndFinish(run, rng, zoneMix, t, onEvent);
    return { t: fin.t, opening: 'fake', finish: fin.finish };
  }

  const fin = crossoverAndFinish(run, rng, zoneMix, t, onEvent);
  return { t: fin.t, opening: 'crossover', finish: fin.finish };
}

/** Contested heave used by medium-bot blunders (shared). */
export function goodBotShootContested(
  run: Run,
  rng: Rng,
  zoneMix: ZoneMix,
  t: number,
  onEvent?: (e: RunEvent) => void,
): { t: number } {
  return shootContested(run, rng, zoneMix, t, onEvent);
}

// --- Step-wise planner for the live demo (same decisions, one input at a time) ---

export type DemoBotCue =
  | { kind: 'pause'; ms: number }
  | { kind: 'tap'; input: 'fake' | 'crossover' | 'drive' }
  | { kind: 'shoot'; holdMs: number };

export type DemoBotMemory = {
  stage: 'need_pause' | 'decide' | 'after_fake' | 'after_cross';
  scoredOpenings: OpeningKind[];
  forceOpening: OpeningKind | null;
  lastOpening: OpeningKind | null;
  /** Score at possession start — detect makes. */
  scoreAtPossession: number;
};

export function createDemoBotMemory(): DemoBotMemory {
  return {
    stage: 'need_pause',
    scoredOpenings: [],
    forceOpening: null,
    lastOpening: null,
    scoreAtPossession: 0,
  };
}

function demoHoldMs(rng: Rng, greenWidth: number, zoneMix: ZoneMix): number {
  return treeHoldMs(rng, greenWidth, zoneMix);
}

/**
 * Next cue for the attract-mode bot. Caller applies pauses before actions.
 * `now` is game-clock ms (for OPEN window / slide timing).
 */
export function nextDemoBotCue(
  snap: {
    phase: string;
    profile: DefenderProfile | null;
    defender: DefenderSnapshot;
    playerSide: Side;
    greenWidth: number;
    score: number;
  },
  now: number,
  mem: DemoBotMemory,
  rng: Rng,
  zoneMix: ZoneMix,
  pauseMinMs: number,
  pauseMaxMs: number,
): { cue: DemoBotCue; mem: DemoBotMemory } {
  const pause = (): DemoBotCue => ({
    kind: 'pause',
    ms: rng.int(pauseMinMs, pauseMaxMs),
  });

  if (snap.phase !== 'idle') {
    return { cue: pause(), mem };
  }

  if (mem.stage === 'need_pause') {
    return {
      cue: pause(),
      mem: {
        ...mem,
        stage: 'decide',
        scoreAtPossession: snap.score,
      },
    };
  }

  if (mem.stage === 'decide') {
    if (!snap.profile) {
      return {
        cue: { kind: 'shoot', holdMs: demoHoldMs(rng, snap.greenWidth, zoneMix) },
        mem: { ...mem, stage: 'need_pause', lastOpening: null },
      };
    }

    if (
      snap.defender.state === 'WYCHYLONY' ||
      snap.defender.state === 'ZACHWIANY' ||
      snap.defender.state === 'W_POWIETRZU'
    ) {
      return {
        cue: { kind: 'tap', input: 'drive' },
        mem: { ...mem, stage: 'need_pause', lastOpening: null },
      };
    }

    const openings =
      mem.forceOpening !== null
        ? mem.forceOpening === 'fake'
          ? (['crossover', 'crossover'] as OpeningKind[])
          : (['fake', 'fake'] as OpeningKind[])
        : mem.scoredOpenings;
    const opening = pickOpening(openings, rng, snap.profile);
    const cleared: DemoBotMemory = {
      ...mem,
      forceOpening: null,
      lastOpening: opening,
    };

    if (opening === 'fake') {
      return {
        cue: { kind: 'tap', input: 'fake' },
        mem: { ...cleared, stage: 'after_fake' },
      };
    }
    return {
      cue: { kind: 'tap', input: 'crossover' },
      mem: { ...cleared, stage: 'after_cross' },
    };
  }

  if (mem.stage === 'after_fake') {
    if (snap.defender.state === 'W_POWIETRZU' && rng.chance(0.25)) {
      return {
        cue: { kind: 'shoot', holdMs: demoHoldMs(rng, snap.greenWidth, zoneMix) },
        mem: { ...mem, stage: 'need_pause' },
      };
    }
    return {
      cue: { kind: 'tap', input: 'crossover' },
      mem: { ...mem, stage: 'after_cross' },
    };
  }

  // after_cross
  if (
    snap.defender.state === 'WYCHYLONY' ||
    snap.defender.state === 'ZACHWIANY' ||
    snap.defender.state === 'W_POWIETRZU'
  ) {
    return {
      cue: { kind: 'tap', input: 'drive' },
      mem: { ...mem, stage: 'need_pause' },
    };
  }

  const openLeft = openRemainingMs(snap.defender, snap.playerSide, now);
  if (isOpen(snap.defender, snap.playerSide) && openLeft >= GOOD_OPEN_SHOT_MS) {
    return {
      cue: { kind: 'shoot', holdMs: demoHoldMs(rng, snap.greenWidth, zoneMix) },
      mem: { ...mem, stage: 'need_pause' },
    };
  }

  if (defenderNotMovedYet(snap.defender, now) || isOpen(snap.defender, snap.playerSide)) {
    return {
      cue: { kind: 'tap', input: 'drive' },
      mem: { ...mem, stage: 'need_pause' },
    };
  }

  return {
    cue: { kind: 'shoot', holdMs: demoHoldMs(rng, snap.greenWidth, zoneMix) },
    mem: { ...mem, stage: 'need_pause' },
  };
}

/** After a possession returns to idle, record opening if we scored. */
export function settleDemoBotPossession(
  mem: DemoBotMemory,
  score: number,
): DemoBotMemory {
  const scored = score > mem.scoreAtPossession;
  let scoredOpenings = mem.scoredOpenings;
  if (scored && mem.lastOpening) {
    scoredOpenings = [...scoredOpenings, mem.lastOpening];
    if (scoredOpenings.length > 4) scoredOpenings = scoredOpenings.slice(-4);
  }
  return {
    ...mem,
    stage: 'need_pause',
    scoredOpenings,
    lastOpening: null,
    scoreAtPossession: score,
  };
}

export function noteDemoBotMethodRead(mem: DemoBotMemory): DemoBotMemory {
  if (mem.scoredOpenings.length === 0) return mem;
  const last = mem.scoredOpenings[mem.scoredOpenings.length - 1]!;
  return {
    ...mem,
    forceOpening: last === 'fake' ? 'crossover' : 'fake',
  };
}
