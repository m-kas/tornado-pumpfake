/** Cross-possession scoring-method memory (PRZEJRZAŁ CIĘ! / coach "rozgryzł cię"). */

import type { MethodMemoryConfig } from '../config';
import { methodKey, type ScoringMethod } from './possessionLog';

export type MethodMemoryState = {
  /** Last method that scored (null = nothing remembered). */
  lastMethod: ScoringMethod | null;
  /** Consecutive makes with `lastMethod`. */
  makeStreak: number;
  /** True after the signal was shown once while the current read is armed. */
  signalShown: boolean;
};

export function createMethodMemory(): MethodMemoryState {
  return { lastMethod: null, makeStreak: 0, signalShown: false };
}

export function methodMatches(a: ScoringMethod, b: ScoringMethod): boolean {
  return methodKey(a) === methodKey(b);
}

/**
 * After a make: update streak. Different method resets memory.
 * Misses / turnovers do not clear memory (only a different scoring method does).
 */
export function recordScoringMethod(
  state: MethodMemoryState,
  method: ScoringMethod,
): MethodMemoryState {
  if (method.finishing === 'none') return state;
  if (state.lastMethod && methodMatches(state.lastMethod, method)) {
    return {
      lastMethod: method,
      makeStreak: state.makeStreak + 1,
      signalShown: false,
    };
  }
  return { lastMethod: method, makeStreak: 1, signalShown: false };
}

/**
 * Read is armed when the profile enables memory and the player has already
 * scored `triggerAfterMakes` times in a row with the same method.
 */
export function isReadArmed(state: MethodMemoryState, config: MethodMemoryConfig | undefined): boolean {
  if (!config?.enabled || !state.lastMethod) return false;
  return state.makeStreak >= config.triggerAfterMakes;
}

/**
 * Does the current possession's method (opening so far + optional finish)
 * match the learned method closely enough to apply the read?
 */
export function methodAttemptMatches(
  learned: ScoringMethod,
  current: ScoringMethod,
): boolean {
  if (learned.finishing === 'none') return false;
  // Full match when finishing is known.
  if (current.finishing !== 'none') {
    return methodMatches(learned, current);
  }
  // Mid-possession: opening must match (combo requires both fake+cross already logged).
  if (learned.opening === 'none') return false;
  if (current.opening === 'none') return false;
  if (learned.opening === 'combo') return current.opening === 'combo';
  return current.opening === learned.opening || current.opening === 'combo';
}

export type ReadModifiers = {
  active: boolean;
  /** Show PRZEJRZAŁ CIĘ! this time. */
  announce: boolean;
  reactionFactor: number;
  bitePenalty: number;
  biteFactor?: number;
};

export function readModifiers(
  state: MethodMemoryState,
  config: MethodMemoryConfig | undefined,
  currentMethod: ScoringMethod,
): { modifiers: ReadModifiers; nextState: MethodMemoryState } {
  const armed = isReadArmed(state, config);
  if (!armed || !state.lastMethod || !config) {
    return {
      modifiers: { active: false, announce: false, reactionFactor: 1, bitePenalty: 0 },
      nextState: state,
    };
  }
  if (!methodAttemptMatches(state.lastMethod, currentMethod)) {
    return {
      modifiers: { active: false, announce: false, reactionFactor: 1, bitePenalty: 0 },
      nextState: state,
    };
  }
  const announce = !state.signalShown;
  return {
    modifiers: {
      active: true,
      announce,
      reactionFactor: config.reactionFactor,
      bitePenalty: config.bitePenalty,
      biteFactor: config.biteFactor,
    },
    nextState: announce ? { ...state, signalShown: true } : state,
  };
}
