/**
 * Shared good/medium decision tree used by balanceSim and the title demo.
 * Pure logic — no Phaser.
 */

import { CONFIG, type DefenderProfile } from '../config';
import { ROSTER } from '../data/roster';
import { isOpen, type DefenderSnapshot } from './defender';
import { createDemoGameMode } from './demoMode';
import { createDualRng } from './dualRng';
import { createRun, holdMsForZone, type Run, type RunEvent } from './possession';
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

// --- Attract-mode director: pick a play at possession start, then execute ---

export type DemoPlay =
  | 'fake_shot'
  | 'cross_drive'
  | 'ankle_combo'
  | 'cross_shot_close';

/** Showcase playlist — rotated so ankle / swish show up in a short attract loop. */
export const DEMO_PLAYBOOK: readonly DemoPlay[] = [
  'ankle_combo',
  'fake_shot',
  'cross_drive',
  'cross_shot_close',
  'fake_shot',
  'ankle_combo',
  'cross_shot_close',
  'cross_drive',
];

export type DemoBotCue =
  | { kind: 'pause'; ms: number }
  | { kind: 'tap'; input: 'fake' | 'crossover' | 'drive' }
  | { kind: 'shoot'; holdMs: number };

export type DemoBotMemory = {
  /** Waiting for first-action pause, mid-play react, or next action. */
  stage: 'pick' | 'first_pause' | 'act' | 'react';
  play: DemoPlay | null;
  /** Index into the current play's action list (0-based). */
  step: number;
  actionsUsed: number;
  playIndex: number;
  scoredOpenings: OpeningKind[];
  forceOpening: OpeningKind | null;
  lastOpening: OpeningKind | null;
  scoreAtPossession: number;
  /**
   * After max actions with a GOTOWY defender: finish with crossover then drive
   * instead of a contested shot (cuts attract-mode blocks).
   */
  escapeDrive: boolean;
};

export const DEMO_MAX_ACTIONS = 3;

// Keep numbers aligned with demoMode (DEMO_FIRST_PAUSE_* / DEMO_REACT_*).
const DIRECTOR_FIRST_MIN = 400;
const DIRECTOR_FIRST_MAX = 700;
const DIRECTOR_REACT_MIN = 150;
const DIRECTOR_REACT_MAX = 250;

/** Demo skill: release near green centre for mostly SWISH. */
export const DEMO_SKILL: TreeSkill = {
  reactMin: DIRECTOR_REACT_MIN,
  reactMax: DIRECTOR_REACT_MAX,
  greenCentreHold: true,
};

export function createDemoBotMemory(): DemoBotMemory {
  return {
    stage: 'pick',
    play: null,
    step: 0,
    actionsUsed: 0,
    playIndex: 0,
    scoredOpenings: [],
    forceOpening: null,
    lastOpening: null,
    scoreAtPossession: 0,
    escapeDrive: false,
  };
}

function demoHoldMs(rng: Rng, greenWidth: number): number {
  return holdMsNearGreenCenter(greenWidth, rng);
}

function pickDemoPlay(mem: DemoBotMemory, rng: Rng): { play: DemoPlay; playIndex: number } {
  if (mem.forceOpening === 'fake') {
    return { play: 'fake_shot', playIndex: mem.playIndex };
  }
  if (mem.forceOpening === 'crossover') {
    return { play: 'cross_shot_close', playIndex: mem.playIndex };
  }
  const idx = mem.playIndex % DEMO_PLAYBOOK.length;
  // Tiny jitter so two seeds don't lock forever on the same order.
  const offset = rng.chance(0.15) ? 1 : 0;
  const playIndex = idx + offset;
  return {
    play: DEMO_PLAYBOOK[playIndex % DEMO_PLAYBOOK.length]!,
    playIndex: playIndex + 1,
  };
}

function openingForPlay(play: DemoPlay): OpeningKind | null {
  if (play === 'fake_shot' || play === 'ankle_combo') return 'fake';
  if (play === 'cross_drive' || play === 'cross_shot_close') return 'crossover';
  return null;
}

/**
 * Next scripted action for the current play, or null when the possession should end
 * with a forced green-centre shot.
 */
function directorAction(
  play: DemoPlay,
  step: number,
  snap: {
    profile: DefenderProfile | null;
    defender: DefenderSnapshot;
    playerSide: Side;
  },
  now: number,
): 'fake' | 'crossover' | 'drive' | 'shoot' {
  if (!snap.profile) return 'shoot';

  // Opportunistic finishes mid-script.
  if (
    snap.defender.state === 'WYCHYLONY' ||
    snap.defender.state === 'ZACHWIANY'
  ) {
    return play === 'cross_drive' || step >= 1 ? 'drive' : 'shoot';
  }

  switch (play) {
    case 'fake_shot':
      if (step === 0) return 'fake';
      return 'shoot';
    case 'cross_drive':
      if (step === 0) return 'crossover';
      return 'drive';
    case 'ankle_combo':
      if (step === 0) return 'fake';
      if (step === 1) {
        // Airborne bite → crossover for ANKLE BREAKER; else retry fake once.
        if (snap.defender.state === 'W_POWIETRZU') return 'crossover';
        if (snap.defender.state === 'GOTOWY') return 'fake';
        return 'crossover';
      }
      if (step === 2) {
        if (snap.defender.state === 'W_POWIETRZU') return 'crossover';
        return 'shoot';
      }
      return 'shoot';
    case 'cross_shot_close':
      if (step === 0) return 'crossover';
      // Shoot when defender closes (sliding / contested) or window is short.
      if (
        !isOpen(snap.defender, snap.playerSide) ||
        openRemainingMs(snap.defender, snap.playerSide, now) < GOOD_OPEN_SHOT_MS
      ) {
        return 'shoot';
      }
      // Still open long enough — wait one more react then shoot anyway.
      return step >= 1 ? 'shoot' : 'shoot';
    default:
      return 'shoot';
  }
}

/**
 * Next cue for the attract-mode director bot.
 * Pause 400–700 ms only before the first action; mid-play react 150–250 ms.
 * Max 3 actions then forced shot. `now` is game-clock ms.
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
  _zoneMix: ZoneMix,
  firstPauseMinMs = DIRECTOR_FIRST_MIN,
  firstPauseMaxMs = DIRECTOR_FIRST_MAX,
): { cue: DemoBotCue; mem: DemoBotMemory } {
  if (snap.phase !== 'idle') {
    return { cue: { kind: 'pause', ms: DIRECTOR_REACT_MIN }, mem };
  }

  if (mem.stage === 'pick') {
    const { play, playIndex } = pickDemoPlay(mem, rng);
    return {
      cue: { kind: 'pause', ms: rng.int(firstPauseMinMs, firstPauseMaxMs) },
      mem: {
        ...mem,
        stage: 'first_pause',
        play,
        playIndex,
        step: 0,
        actionsUsed: 0,
        forceOpening: null,
        lastOpening: openingForPlay(play),
        scoreAtPossession: snap.score,
      },
    };
  }

  if (mem.stage === 'first_pause' || mem.stage === 'react') {
    // Pause already consumed by the driver — execute next action.
    mem = { ...mem, stage: 'act' };
  }

  if (mem.stage === 'act' && mem.play) {
    // Escape finish: drive after the forced crossover.
    if (mem.escapeDrive) {
      return {
        cue: { kind: 'tap', input: 'drive' },
        mem: {
          ...mem,
          stage: 'pick',
          play: null,
          step: 0,
          actionsUsed: 0,
          escapeDrive: false,
        },
      };
    }

    const atCap = mem.actionsUsed >= DEMO_MAX_ACTIONS;
    const forceShot = atCap;
    const action = forceShot
      ? 'shoot'
      : directorAction(mem.play, mem.step, snap, now);

    if (action === 'shoot') {
      let holdMs = demoHoldMs(rng, snap.greenWidth);
      // Contested is evaluated at release (after hold). Keep the hold inside the
      // OPEN window so the defender cannot recover to GOTOWY mid-charge.
      const remaining = openRemainingMs(snap.defender, snap.playerSide, now);
      const stunned =
        snap.defender.state === 'ZACHWIANY' || snap.defender.state === 'WYCHYLONY';
      const openNow = isOpen(snap.defender, snap.playerSide);
      if (openNow && Number.isFinite(remaining) && remaining > 120) {
        holdMs = Math.min(holdMs, Math.max(120, remaining - 40));
      }
      const safeOpen = openNow && (stunned || remaining >= holdMs);

      if (!safeOpen) {
        // Closing / short airborne window → drive (layup) while still open.
        if (openNow && snap.defender.state !== 'GOTOWY') {
          return {
            cue: { kind: 'tap', input: 'drive' },
            mem: {
              ...mem,
              stage: 'pick',
              play: null,
              step: 0,
              actionsUsed: 0,
              escapeDrive: false,
            },
          };
        }
        // After 3 actions (or contested GOTOWY): crossover → drive, not a block.
        return {
          cue: { kind: 'tap', input: 'crossover' },
          mem: {
            ...mem,
            stage: 'react',
            step: mem.step + 1,
            actionsUsed: mem.actionsUsed + 1,
            escapeDrive: true,
            lastOpening: 'crossover',
          },
        };
      }

      return {
        cue: { kind: 'shoot', holdMs },
        mem: {
          ...mem,
          stage: 'pick',
          play: null,
          step: 0,
          actionsUsed: 0,
          escapeDrive: false,
        },
      };
    }

    if (action === 'drive') {
      return {
        cue: { kind: 'tap', input: 'drive' },
        mem: {
          ...mem,
          stage: 'pick',
          play: null,
          step: 0,
          actionsUsed: 0,
          escapeDrive: false,
        },
      };
    }

    return {
      cue: { kind: 'tap', input: action },
      mem: {
        ...mem,
        stage: 'react',
        step: mem.step + 1,
        actionsUsed: mem.actionsUsed + 1,
      },
    };
  }

  // Fallback: green shot.
  return {
    cue: { kind: 'shoot', holdMs: demoHoldMs(rng, snap.greenWidth) },
    mem: { ...mem, stage: 'pick', play: null, step: 0, actionsUsed: 0, escapeDrive: false },
  };
}

/** Mid-play react delay for the live driver (after a tap returns to idle). */
export function demoReactMs(rng: Rng): number {
  return rng.int(DIRECTOR_REACT_MIN, DIRECTOR_REACT_MAX);
}

/** After a possession returns to idle, advance playbook / record opening if we scored. */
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
    stage: 'pick',
    play: null,
    step: 0,
    actionsUsed: 0,
    scoredOpenings,
    lastOpening: null,
    scoreAtPossession: score,
    escapeDrive: false,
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

/**
 * Pure director simulation for Vitest — counts finished possessions, SWISH, ANKLE.
 * Uses the same cue loop as the live DemoDriver (seeded).
 */
export function simulateDemoDirector(
  seed: number,
  durationMs = 60_000,
  level = 5,
): { possessions: number; swish: number; ankle: number; blocks: number } {
  setActiveTreeSkill(DEMO_SKILL);
  const dual = createDualRng(seed);
  const run = createRun({
    mode: createDemoGameMode(level),
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    seed,
    playerId: ROSTER[0]!.id,
    roster: ROSTER,
    startLevel: level,
    wouldBeatHighScore: () => false,
  });

  let t = 0;
  let mem = createDemoBotMemory();
  let possessions = 0;
  let swish = 0;
  let ankle = 0;
  let blocks = 0;
  let waitUntil = 0;
  let releaseAt = -1;
  let shooting = false;
  let busy = false;
  let lastPhase = '';

  const onEvent = (e: RunEvent) => {
    if (e.type === 'possession_end') possessions += 1;
    if (e.type === 'shot_resolved' && e.made && e.kind === 'swish') swish += 1;
    if (e.type === 'ankle_breaker') ankle += 1;
    if (e.type === 'blocked') blocks += 1;
  };

  for (const e of run.advance(0)) onEvent(e);
  if (run.snapshot().phase === 'banner') {
    for (const e of run.dismissBanner(0)) onEvent(e);
  }

  const STEP = 16;
  while (t < durationMs) {
    t += STEP;
    for (const e of run.advance(t)) onEvent(e);
    const snap = run.snapshot();

    if (lastPhase !== 'idle' && snap.phase === 'idle' && !shooting) {
      busy = false;
      if (mem.stage === 'react') {
        waitUntil = t + demoReactMs(dual.actionRng);
      } else if (mem.stage === 'pick') {
        mem = settleDemoBotPossession(mem, snap.score);
        waitUntil = t;
      } else {
        waitUntil = t + demoReactMs(dual.actionRng);
      }
    }
    lastPhase = snap.phase;

    if (shooting) {
      if (t >= releaseAt) {
        shooting = false;
        busy = false;
        for (const e of run.input('shootRelease', t)) onEvent(e);
        waitUntil = t;
      }
      continue;
    }

    if (busy) continue;
    if (snap.phase !== 'idle') continue;
    if (t < waitUntil) continue;

    const { cue, mem: next } = nextDemoBotCue(
      {
        phase: snap.phase,
        profile: snap.profile,
        defender: snap.defender,
        playerSide: snap.playerSide,
        greenWidth: snap.greenWidth,
        score: snap.score,
      },
      t,
      mem,
      dual.actionRng,
      GOOD_ZONE_MIX,
      DIRECTOR_FIRST_MIN,
      DIRECTOR_FIRST_MAX,
    );
    mem = next;

    if (cue.kind === 'pause') {
      waitUntil = t + cue.ms;
      continue;
    }
    if (cue.kind === 'tap') {
      busy = true;
      for (const e of run.input(cue.input, t)) onEvent(e);
      continue;
    }
    busy = true;
    shooting = true;
    releaseAt = t + cue.holdMs;
    for (const e of run.input('shootStart', t)) onEvent(e);
  }

  setActiveTreeSkill(GOOD_SKILL);
  return { possessions, swish, ankle, blocks };
}

export { DIRECTOR_FIRST_MIN, DIRECTOR_FIRST_MAX, DIRECTOR_REACT_MIN, DIRECTOR_REACT_MAX };

