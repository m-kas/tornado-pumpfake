import { CONFIG } from '../config';

/** True when streak just reached the x2 or x3 multiplier step. */
export function shouldPulseStreak(prev: number, next: number): boolean {
  if (next <= prev) return false;
  return next === CONFIG.streak.x2At || next === CONFIG.streak.x3At;
}
