/**
 * Cosmetic blink clock (Etap 8h). Each character blinks on its own schedule.
 * Closed eyes last about 120 ms, and only in poses that have blink frames.
 */

import { CONFIG } from '../config';

export type BlinkClock = {
  nextAt: number;
  closedUntil: number;
};

export function blinkGapMs(rng: () => number): number {
  const min = CONFIG.fx.blinkGapMinMs;
  const max = CONFIG.fx.blinkGapMaxMs;
  const span = max - min;
  return min + Math.floor(rng() * (span + 1));
}

export function startBlinkClock(now: number, rng: () => number): BlinkClock {
  return { nextAt: now + blinkGapMs(rng), closedUntil: 0 };
}

export function blinkAllowed(pose: string): boolean {
  return pose === 'dribbleA' || pose === 'dribbleB' || pose === 'readyA' || pose === 'readyB';
}

export function blinkEnabled(reducedMotion: boolean): boolean {
  return !reducedMotion;
}

/**
 * Advance one character. When the pose cannot blink, eyes stay open and a due
 * blink waits until a blink pose returns.
 */
export function stepBlink(
  clock: BlinkClock,
  now: number,
  rng: () => number,
  poseAllows: boolean,
  reducedMotion: boolean,
): { clock: BlinkClock; closed: boolean } {
  if (!blinkEnabled(reducedMotion) || !poseAllows) {
    return { clock: { nextAt: clock.nextAt, closedUntil: 0 }, closed: false };
  }
  if (clock.closedUntil > 0 && now < clock.closedUntil) {
    return { clock, closed: true };
  }
  let next = clock;
  if (clock.closedUntil > 0 && now >= clock.closedUntil) {
    next = { nextAt: clock.nextAt, closedUntil: 0 };
  }
  if (now >= next.nextAt) {
    return {
      clock: { nextAt: now + blinkGapMs(rng), closedUntil: now + CONFIG.fx.blinkClosedMs },
      closed: true,
    };
  }
  return { clock: next, closed: false };
}
