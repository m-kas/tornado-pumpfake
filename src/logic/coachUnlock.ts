/** Logo-tap unlock for coach mode. Pure — no Phaser. */

export type CoachTapState = {
  /** Tap times still inside the current window (ms). */
  taps: number[];
};

export function createCoachTapState(): CoachTapState {
  return { taps: [] };
}

export type CoachTapResult = {
  state: CoachTapState;
  /** 1–5 count inside the window after this tap. */
  count: number;
  unlocked: boolean;
};

/**
 * Count logo taps. A tap more than `windowMs` after the first tap in the
 * current streak starts a new streak (reset after a gap).
 */
export function noteCoachLogoTap(
  state: CoachTapState,
  atMs: number,
  needed: number,
  windowMs: number,
): CoachTapResult {
  const first = state.taps[0];
  const stale = first !== undefined && atMs - first > windowMs;
  const taps = stale ? [atMs] : [...state.taps, atMs];
  const count = taps.length;
  const unlocked = count >= needed;
  return {
    state: { taps: unlocked ? [] : taps },
    count,
    unlocked,
  };
}

/** Hint on the menu LED: only before unlock, and only from the configured level. */
export function coachHintVisible(
  unlocked: boolean,
  bestClassicLevel: number,
  fromLevel: number,
): boolean {
  if (unlocked) return false;
  return bestClassicLevel >= fromLevel;
}

export const COACH_HINT_LED = 'PSST! TRENER CZEKA: STUKNIJ 5 RAZY W LOGO';
export const COACH_UNLOCK_BOARD = 'TRENER CIĘ WIDZI!';
