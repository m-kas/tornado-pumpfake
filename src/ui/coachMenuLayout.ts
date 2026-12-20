/** Unlock plate geometry on the title menu. Pure — no Phaser. */

import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';
import { COACH_UNLOCK_BOARD } from '../logic/coachUnlock';
import { GRAJ_TOP, titleBounds } from './titleLayout';

export const UNLOCK_BOARD_GAP = 2;

export type UnlockBoardRect = { x: number; y: number; w: number; h: number };

/** Dark plate centered on the title lettering, bold HUD text at integer scale. */
export function unlockBoardRect(): UnlockBoardRect {
  const title = titleBounds();
  const w = measureTextWidth(COACH_UNLOCK_BOARD, true) + 4;
  const h = FONT_LINE_HEIGHT + 2;
  const cx = title.x + Math.floor(title.w / 2);
  const cy = title.y + Math.floor(title.h / 2);
  const x = cx - Math.floor(w / 2);
  const y = cy - Math.floor(h / 2);
  return { x, y, w, h };
}

export function unlockBoardCenter(): { x: number; y: number } {
  const rect = unlockBoardRect();
  return { x: rect.x + Math.floor(rect.w / 2), y: rect.y + Math.floor(rect.h / 2) };
}

/** Gap from the plate bottom to the GRAJ button top. */
export function unlockBoardGrajGap(): number {
  const plate = unlockBoardRect();
  return GRAJ_TOP - (plate.y + plate.h);
}
