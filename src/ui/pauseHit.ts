/**
 * Pause control geometry in the HUD row (Etap 8c / 8e).
 * Icon ~7×7 at x ≈ 141; touch target ≥24×20.
 */

import { GAME_WIDTH } from '../config';

/** Pause icon centre (Etap 8e: ok. x 141). */
export const HUD_PAUSE_ICON_X = 141;

/** Visual bars size. */
export const PAUSE_ICON = { w: 7, h: 7 } as const;

/** Minimum touch target (PLAN: co najmniej 24 × 20). */
export const PAUSE_HIT = { w: 24, h: 20 } as const;

export function pauseHitBox(): { x: number; y: number; w: number; h: number } {
  const x = Math.round(HUD_PAUSE_ICON_X - PAUSE_HIT.w / 2);
  return { x, y: 0, w: PAUSE_HIT.w, h: Math.max(PAUSE_HIT.h, 20) };
}

export function pauseIconCenter(): { x: number; y: number } {
  return { x: HUD_PAUSE_ICON_X, y: 6 };
}

export function isPauseHit(px: number, py: number): boolean {
  const hit = pauseHitBox();
  return px >= hit.x && px < hit.x + hit.w && py >= hit.y && py < hit.y + hit.h;
}

/** Clock sits flush to x 178; exported so tests can assert the pause gap. */
export const PAUSE_CLOCK_RIGHT = GAME_WIDTH - 2;
