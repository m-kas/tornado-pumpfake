/**
 * Title letter shine — colors and wave timing (pure, testable).
 */

import { TEAM, hexToNumber } from '../data/team';

/** Title base fill: soft off-white so the white shine reads clearly. */
export const TITLE_COLOR = TEAM.paleta.bialy.cien;
/** Shine peak — pure white. */
export const TITLE_SHINE_COLOR = TEAM.paleta.bialy.swiatlo;
/** Each letter stays bright this long during the L→R wave. */
export const TITLE_SHINE_LETTER_MS = 80;
/** Second title line starts this many ms after the first. */
export const TITLE_SHINE_LINE2_DELAY_MS = 60;
/** How often the shine wave repeats. */
export const TITLE_SHINE_PERIOD_MS = 5000;

export type Rgb = { r: number; g: number; b: number };

export function hexToRgb(hex: string): Rgb {
  const n = hexToNumber(hex);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Per-channel |shine − base| deltas (0–255). */
export function titleShineChannelDelta(
  base = TITLE_COLOR,
  shine = TITLE_SHINE_COLOR,
): Rgb {
  const a = hexToRgb(base);
  const b = hexToRgb(shine);
  return {
    r: Math.abs(b.r - a.r),
    g: Math.abs(b.g - a.g),
    b: Math.abs(b.b - a.b),
  };
}

/** Start ms for letter `indexInLine` on `line` (0 = first line). */
export function titleShineStartMs(
  line: number,
  indexInLine: number,
  letterMs = TITLE_SHINE_LETTER_MS,
  line2DelayMs = TITLE_SHINE_LINE2_DELAY_MS,
): number {
  const lineDelay = line > 0 ? line2DelayMs : 0;
  return lineDelay + indexInLine * letterMs;
}
