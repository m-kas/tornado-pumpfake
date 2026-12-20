/**
 * Title letter shine — colors and wave timing (pure, testable).
 */

import { TEAM, hexToNumber } from '../data/team';

/** Rest face uses the three white shades; shine peak is gold. */
export const TITLE_COLOR = TEAM.paleta.bialy.baza;
export const TITLE_SHINE_COLOR = TEAM.gra.strefaZolta;
export const TITLE_NEIGHBOR_COLOR = TEAM.paleta.bialy.swiatlo;
/** Each letter stays gold this long during the L→R wave. */
export const TITLE_SHINE_LETTER_MS = 70;
/** Second title line starts this many ms after the first. */
export const TITLE_SHINE_LINE2_DELAY_MS = 60;
/** How often the shine wave repeats. */
export const TITLE_SHINE_PERIOD_MS = 3500;
/** Star blink after the last letter of line 2. */
export const TITLE_STAR_MS = 250;
export const TITLE_STAR_FRAMES = 2;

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

export function titleShineEndMs(
  line1Len: number,
  line2Len: number,
  letterMs = TITLE_SHINE_LETTER_MS,
  line2DelayMs = TITLE_SHINE_LINE2_DELAY_MS,
): number {
  const line1End = line1Len * letterMs;
  const line2End = line2DelayMs + line2Len * letterMs;
  return Math.max(line1End, line2End);
}

export type TitleShineRole = 'rest' | 'gold' | 'white';

/** Role of a letter during a shine that started at t=0. */
export function titleShineRole(
  line: number,
  indexInLine: number,
  lineLen: number,
  elapsedMs: number,
): TitleShineRole {
  const start = titleShineStartMs(line, indexInLine);
  if (elapsedMs >= start && elapsedMs < start + TITLE_SHINE_LETTER_MS) return 'gold';
  const prev = indexInLine > 0 ? titleShineStartMs(line, indexInLine - 1) : -1;
  const next = indexInLine + 1 < lineLen ? titleShineStartMs(line, indexInLine + 1) : -1;
  if (prev >= 0 && elapsedMs >= prev && elapsedMs < prev + TITLE_SHINE_LETTER_MS) return 'white';
  if (next >= 0 && elapsedMs >= next && elapsedMs < next + TITLE_SHINE_LETTER_MS) return 'white';
  return 'rest';
}
