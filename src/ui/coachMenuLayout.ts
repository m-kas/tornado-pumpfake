/** Unlock plate geometry on the title menu. Pure — no Phaser. */

import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';
import { COACH_UNLOCK_BOARD } from '../logic/coachUnlock';
import { GRAJ_TOP, titleBounds } from './titleLayout';

export const UNLOCK_BOARD_GAP = 2;

export type UnlockBoardRect = { x: number; y: number; w: number; h: number };

/** Plate sits in the band between PUMPFAKE and GRAJ, with ≥2 px gaps. */
export function unlockBoardRect(): UnlockBoardRect {
  const title = titleBounds();
  const w = measureTextWidth(COACH_UNLOCK_BOARD) + 4;
  const h = FONT_LINE_HEIGHT + 2;
  const bandTop = title.y + title.h + UNLOCK_BOARD_GAP;
  const bandBottom = GRAJ_TOP - UNLOCK_BOARD_GAP;
  const slack = Math.max(0, bandBottom - bandTop - h);
  const y = bandTop + Math.floor(slack / 2);
  const x = Math.floor((180 - w) / 2);
  return { x, y, w, h };
}

export function unlockBoardCenter(): { x: number; y: number } {
  const rect = unlockBoardRect();
  return { x: rect.x + Math.floor(rect.w / 2), y: rect.y + Math.floor(rect.h / 2) };
}
