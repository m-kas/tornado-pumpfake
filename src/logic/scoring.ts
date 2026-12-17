import { CONFIG } from '../config';
import { streakMultiplier } from './shot';

export type ScoreInput = {
  /** Base points for the finish (3 for three, 2 for layup) before bonuses. */
  basePoints: number;
  swish: boolean;
  ankleBreaker: boolean;
  buzzerBeater: boolean;
  /** Streak count after this make (1 = first make of a streak). */
  streakAfterMake: number;
  moneyBall: boolean;
};

export type ScoreBreakdown = {
  raw: number;
  streakMult: number;
  moneyMult: number;
  total: number;
};

/**
 * (base + bonuses) × streak multiplier × money-ball ×2.
 * Bonuses: SWISH +1, ANKLE BREAKER +2, BUZZER BEATER +1.
 */
export function computeScore(input: ScoreInput): ScoreBreakdown {
  let raw = input.basePoints;
  if (input.swish) raw += CONFIG.points.swishBonus;
  if (input.ankleBreaker) raw += CONFIG.points.ankleBreakerBonus;
  if (input.buzzerBeater) raw += CONFIG.points.buzzerBeaterBonus;

  const streakMult = streakMultiplier(input.streakAfterMake);
  const moneyMult = input.moneyBall ? 2 : 1;
  return {
    raw,
    streakMult,
    moneyMult,
    total: raw * streakMult * moneyMult,
  };
}

/** True when the shot clock is in the last second at release. */
export function isBuzzerBeater(clockMsAtRelease: number, windowMs = CONFIG.buzzerBeaterMs): boolean {
  return clockMsAtRelease > 0 && clockMsAtRelease <= windowMs;
}

/** Whether this make restores a life (streak hits the configured threshold). */
export function shouldRestoreLife(streakAfterMake: number, threshold: number = CONFIG.lifeOnStreakAt): boolean {
  return threshold > 0 && streakAfterMake === threshold;
}
