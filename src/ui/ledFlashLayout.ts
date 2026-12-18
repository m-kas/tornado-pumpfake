/**
 * Pure LED flash band layout — slogan drawn twice, left and right of the backboard.
 */

import { GAME_WIDTH } from '../config';
import { COURT } from '../gfx/court';
import { ledTextWidth, renderLedText } from '../gfx/ledFont';

export type LedBand = { x0: number; x1: number };

/** Backboard horizontal span from COURT.hoopX + COURT.backboardW (exclusive right). */
export function ledBackboardSpan(
  hoopX = COURT.hoopX,
  backboardW = COURT.backboardW,
): LedBand {
  const left = hoopX - Math.floor(backboardW / 2);
  return { x0: left, x1: left + backboardW };
}

/** Left band [0 → left hoop edge), right band [right hoop edge → width). */
export function ledFlashBands(gameWidth = GAME_WIDTH): {
  left: LedBand;
  right: LedBand;
  backboard: LedBand;
} {
  const backboard = ledBackboardSpan();
  return {
    left: { x0: 0, x1: backboard.x0 },
    right: { x0: backboard.x1, x1: gameWidth },
    backboard,
  };
}

/** Center a text of width `fw` inside [x0, x1). */
export function centerInBand(fw: number, band: LedBand): number {
  return band.x0 + Math.floor((band.x1 - band.x0 - fw) / 2);
}

/** Flash paint offsets for left and right copies. */
export function ledFlashOffsets(fw: number, gameWidth = GAME_WIDTH): [number, number] {
  const { left, right } = ledFlashBands(gameWidth);
  return [centerInBand(fw, left), centerInBand(fw, right)];
}

/** Band widths — slogan must fit both. */
export function ledFlashBandWidth(gameWidth = GAME_WIDTH): number {
  const { left } = ledFlashBands(gameWidth);
  return left.x1 - left.x0;
}

/**
 * Absolute X positions of lit flash pixels (both copies), clipped to their bands.
 * Used to assert nothing lights under the backboard.
 */
export function ledFlashLitXs(text: string, gameWidth = GAME_WIDTH): number[] {
  const grid = renderLedText(text);
  const fw = grid[0]?.length ?? 0;
  const { left, right } = ledFlashBands(gameWidth);
  const offsets = ledFlashOffsets(fw, gameWidth);
  const bands = [left, right];
  const xs: number[] = [];
  for (let i = 0; i < offsets.length; i += 1) {
    const offset = offsets[i]!;
    const band = bands[i]!;
    for (let gx = 0; gx < fw; gx += 1) {
      const lit = grid.some((row) => row[gx]);
      if (!lit) continue;
      const px = offset + gx;
      if (px < band.x0 || px >= band.x1) continue;
      xs.push(px);
    }
  }
  return xs;
}

/** True when slogan width fits in one flash band. */
export function ledFlashFits(text: string, gameWidth = GAME_WIDTH): boolean {
  return ledTextWidth(text) <= ledFlashBandWidth(gameWidth);
}
