/**
 * Pause control geometry in the HUD row (Etap 8c).
 * Icon ~7×7 between POZ and the clock; touch target ≥24×20.
 */

import { CONFIG, GAME_WIDTH } from '../config';

/** Visual bars size. */
export const PAUSE_ICON = { w: 7, h: 7 } as const;

/** Minimum touch target (PLAN: co najmniej 24 × 20). */
export const PAUSE_HIT = { w: 24, h: 20 } as const;

const HUD_CHAR_W = 6;
const HUD_HEART = { x0: 46, step: 7, w: 5 } as const;
const HUD_HEART_POZ_GAP = 4;

function pozRight(lives: number = CONFIG.lives): number {
  const count = Math.max(1, lives);
  const lastHeart = HUD_HEART.x0 + (count - 1) * HUD_HEART.step + HUD_HEART.w;
  const pozX = lastHeart + HUD_HEART_POZ_GAP;
  return pozX + 6 * HUD_CHAR_W; // "POZ 99"
}

/**
 * Free band roughly x 108–150 (after “POZ N”, before the clock).
 * Centre the hit box in that gap.
 */
export function pauseHitBox(lives: number = CONFIG.lives): { x: number; y: number; w: number; h: number } {
  const afterPoz = pozRight(lives);
  const clockLeft = GAME_WIDTH - 2 - 4 * HUD_CHAR_W; // "9.9"
  const gapLeft = Math.max(afterPoz + 2, 108);
  const gapRight = Math.min(clockLeft - 2, 150);
  const mid = Math.floor((gapLeft + gapRight) / 2);
  const x = Math.round(mid - PAUSE_HIT.w / 2);
  return { x, y: 0, w: PAUSE_HIT.w, h: PAUSE_HIT.h };
}

export function pauseIconCenter(lives: number = CONFIG.lives): { x: number; y: number } {
  const hit = pauseHitBox(lives);
  return {
    x: hit.x + Math.floor(hit.w / 2),
    y: hit.y + Math.floor(hit.h / 2),
  };
}

export function isPauseHit(px: number, py: number, lives: number = CONFIG.lives): boolean {
  const hit = pauseHitBox(lives);
  return px >= hit.x && px < hit.x + hit.w && py >= hit.y && py < hit.y + hit.h;
}
