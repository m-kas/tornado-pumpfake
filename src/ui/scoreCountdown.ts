/** Pure HUD score count-up (no Phaser). */

export const SCORE_COUNT_MS = 300;

export type ScoreCountdown = {
  /** Currently shown integer. */
  display: number;
  /** Score we are counting toward. */
  target: number;
  /** Display value when the current count-up started. */
  from: number;
  /** ms elapsed in the current count-up; null when idle. */
  elapsedMs: number | null;
};

export function createScoreCountdown(score = 0): ScoreCountdown {
  return { display: score, target: score, from: score, elapsedMs: null };
}

/**
 * Advance the countdown. Call every frame with the desired score and frame dt.
 * Starts a new count-up only when `score` differs from the remembered target.
 * Score drops (new game) snap the counter immediately.
 */
export function updateScoreCountdown(
  state: ScoreCountdown,
  score: number,
  dtMs: number,
): ScoreCountdown {
  if (score < state.display) {
    return { display: score, target: score, from: score, elapsedMs: null };
  }

  let next = state;
  if (score !== state.target) {
    next = {
      display: state.display,
      target: score,
      from: state.display,
      elapsedMs: 0,
    };
  }

  if (next.elapsedMs === null) {
    return next;
  }

  if (next.target === next.from) {
    return { display: next.target, target: next.target, from: next.target, elapsedMs: null };
  }

  const elapsed = next.elapsedMs + Math.max(0, dtMs);
  if (elapsed >= SCORE_COUNT_MS) {
    return { display: next.target, target: next.target, from: next.target, elapsedMs: null };
  }

  const t = elapsed / SCORE_COUNT_MS;
  const display = Math.round(next.from + (next.target - next.from) * t);
  return { ...next, display, elapsedMs: elapsed };
}
