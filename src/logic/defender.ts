import type { DefenderProfile } from '../config';
import type { Rng } from './rng';
import {
  consecutiveCrossovers,
  consecutiveFakes,
  logDefenderState,
  type DefenderStateName,
  type PossessionLog,
  type Side,
} from './possessionLog';

export type { DefenderStateName, Side };

export type DefenderSnapshot = {
  active: boolean;
  state: DefenderStateName;
  side: Side;
  /** Side the defender is sliding toward during PRZESUWA_SIE. */
  targetSide: Side;
  /** When the current state ends (game clock). */
  stateEndsAt: number;
  /** When a PRZESUWA_SIE slide begins (after reaction delay, game clock). */
  slideStartsAt: number;
  /** Pending ZACHWIANY after landing from a mid-air crossover. */
  pendingStunned: boolean;
  biteChanceNow: number;
  reactionMsNow: number;
  fakeStreak: number;
  crossoverStreak: number;
};

export type FakeResult = {
  bitten: boolean;
  biteChance: number;
  snapshot: DefenderSnapshot;
};

export type CrossoverResult = {
  ankleCombo: boolean;
  reactionMs: number;
  snapshot: DefenderSnapshot;
};

export type DriveResult =
  | { kind: 'turnover' }
  | { kind: 'layup'; ankleBreaker: boolean };

/** Single definition of OPEN — used by the marker and by shot resolution. */
export function isOpen(snapshot: DefenderSnapshot, playerSide: Side): boolean {
  if (!snapshot.active) return true;
  if (snapshot.state !== 'GOTOWY') return true;
  return snapshot.side !== playerSide;
}

export function createDefender(
  profile: DefenderProfile | null,
  side: Side,
  now: number,
  log: PossessionLog,
): DefenderSnapshot {
  if (!profile) {
    return inactiveSnapshot(side, now);
  }
  const snap: DefenderSnapshot = {
    active: true,
    state: 'GOTOWY',
    side,
    targetSide: side,
    stateEndsAt: Number.POSITIVE_INFINITY,
    slideStartsAt: Number.POSITIVE_INFINITY,
    pendingStunned: false,
    biteChanceNow: profile.biteChance,
    reactionMsNow: profile.reactionMs,
    fakeStreak: 0,
    crossoverStreak: 0,
  };
  logDefenderState(log, now, snap.state, snap.side);
  return snap;
}

export function inactiveSnapshot(side: Side, now: number): DefenderSnapshot {
  return {
    active: false,
    state: 'GOTOWY',
    side,
    targetSide: side,
    stateEndsAt: now,
    slideStartsAt: now,
    pendingStunned: false,
    biteChanceNow: 0,
    reactionMsNow: 0,
    fakeStreak: 0,
    crossoverStreak: 0,
  };
}

/**
 * Advance scheduled defender transitions. Pass game-clock now — never rolls RNG.
 * Returns the snapshot (possibly updated) and whether state changed.
 */
export function tickDefender(
  snapshot: DefenderSnapshot,
  profile: DefenderProfile | null,
  now: number,
  log: PossessionLog,
): { snapshot: DefenderSnapshot; changed: boolean } {
  if (!snapshot.active || !profile) {
    return { snapshot, changed: false };
  }

  let current = snapshot;
  let changed = false;

  if (current.state === 'PRZESUWA_SIE' && now >= current.slideStartsAt && current.side !== current.targetSide) {
    current = { ...current, side: current.targetSide };
  }

  if (current.state === 'PRZESUWA_SIE' && now >= current.stateEndsAt) {
    current = {
      ...current,
      state: 'GOTOWY',
      side: current.targetSide,
      stateEndsAt: Number.POSITIVE_INFINITY,
      slideStartsAt: Number.POSITIVE_INFINITY,
    };
    logDefenderState(log, now, current.state, current.side);
    changed = true;
  } else if (current.state === 'W_POWIETRZU' && now >= current.stateEndsAt) {
    if (current.pendingStunned) {
      current = {
        ...current,
        state: 'ZACHWIANY',
        pendingStunned: false,
        stateEndsAt: now + profile.stunnedMs,
        slideStartsAt: Number.POSITIVE_INFINITY,
      };
    } else {
      current = {
        ...current,
        state: 'GOTOWY',
        pendingStunned: false,
        stateEndsAt: Number.POSITIVE_INFINITY,
        slideStartsAt: Number.POSITIVE_INFINITY,
      };
    }
    logDefenderState(log, now, current.state, current.side);
    changed = true;
  } else if (current.state === 'ZACHWIANY' && now >= current.stateEndsAt) {
    current = {
      ...current,
      state: 'GOTOWY',
      stateEndsAt: Number.POSITIVE_INFINITY,
      slideStartsAt: Number.POSITIVE_INFINITY,
    };
    logDefenderState(log, now, current.state, current.side);
    changed = true;
  }

  return { snapshot: current, changed };
}

export function applyFake(
  snapshot: DefenderSnapshot,
  profile: DefenderProfile | null,
  now: number,
  log: PossessionLog,
  rng: Rng,
): FakeResult {
  const prevFakes = consecutiveFakes(log);
  const biteChance = profile
    ? Math.max(0, profile.biteChance - prevFakes * profile.fakeRepeatPenalty)
    : 0;

  let next = {
    ...snapshot,
    fakeStreak: prevFakes + 1,
    crossoverStreak: 0,
    biteChanceNow: biteChance,
  };

  if (!snapshot.active || !profile) {
    return { bitten: false, biteChance: 0, snapshot: next };
  }

  // Fake only bites from GOTOWY (and later WYCHYLONY). Other states: no effect.
  if (snapshot.state !== 'GOTOWY') {
    return { bitten: false, biteChance, snapshot: next };
  }

  const bitten = rng.chance(biteChance);
  if (bitten) {
    next = {
      ...next,
      state: 'W_POWIETRZU',
      stateEndsAt: now + profile.airMs,
      slideStartsAt: Number.POSITIVE_INFINITY,
      pendingStunned: false,
    };
    logDefenderState(log, now, next.state, next.side);
  }

  return { bitten, biteChance, snapshot: next };
}

/**
 * Player has already flipped side. Defender reacts per matrix.
 * `playerSideAfter` is the side after the crossover.
 */
export function applyCrossover(
  snapshot: DefenderSnapshot,
  profile: DefenderProfile | null,
  now: number,
  log: PossessionLog,
  playerSideAfter: Side,
): CrossoverResult {
  const prevCross = consecutiveCrossovers(log);
  const reactionMs =
    profile && snapshot.active
      ? Math.round(profile.reactionMs * profile.crossoverRepeatFactor ** prevCross)
      : 0;

  let next: DefenderSnapshot = {
    ...snapshot,
    crossoverStreak: prevCross + 1,
    fakeStreak: 0,
    reactionMsNow: reactionMs,
  };

  if (!snapshot.active || !profile) {
    return { ankleCombo: false, reactionMs: 0, snapshot: next };
  }

  if (snapshot.state === 'W_POWIETRZU') {
    next = { ...next, pendingStunned: true, targetSide: playerSideAfter };
    return { ankleCombo: true, reactionMs: 0, snapshot: next };
  }

  if (snapshot.state === 'ZACHWIANY') {
    // State continues; player just changes side.
    next = { ...next, targetSide: playerSideAfter };
    return { ankleCombo: false, reactionMs: 0, snapshot: next };
  }

  // Double crossover during reaction delay (defender has not started sliding yet):
  // returning onto the defender's side → immediate GOTOWY (contested).
  if (
    snapshot.state === 'PRZESUWA_SIE' &&
    now < snapshot.slideStartsAt &&
    playerSideAfter === snapshot.side
  ) {
    next = {
      ...next,
      state: 'GOTOWY',
      side: snapshot.side,
      targetSide: snapshot.side,
      stateEndsAt: Number.POSITIVE_INFINITY,
      slideStartsAt: Number.POSITIVE_INFINITY,
      pendingStunned: false,
      reactionMsNow: 0,
    };
    logDefenderState(log, now, next.state, next.side);
    return { ankleCombo: false, reactionMs: 0, snapshot: next };
  }

  // GOTOWY, or PRZESUWA_SIE after the slide started: chase again (faster on repeats).
  next = {
    ...next,
    state: 'PRZESUWA_SIE',
    targetSide: playerSideAfter,
    // Stay on old side until slideStartsAt so OPEN stays true during the delay.
    slideStartsAt: now + reactionMs,
    stateEndsAt: now + reactionMs + profile.slideMs,
    pendingStunned: false,
  };
  logDefenderState(log, now, next.state, next.side);
  return { ankleCombo: false, reactionMs, snapshot: next };
}

export function resolveDriveVsDefender(
  snapshot: DefenderSnapshot,
  playerSide: Side,
): DriveResult {
  if (!isOpen(snapshot, playerSide) && snapshot.state === 'GOTOWY') {
    return { kind: 'turnover' };
  }
  return {
    kind: 'layup',
    ankleBreaker: snapshot.active && snapshot.state === 'ZACHWIANY',
  };
}

export function msUntilStateEnd(snapshot: DefenderSnapshot, now: number): number {
  if (!snapshot.active || !Number.isFinite(snapshot.stateEndsAt)) return 0;
  return Math.max(0, snapshot.stateEndsAt - now);
}
