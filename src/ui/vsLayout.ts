/**
 * VS screen geometry (Etap 8b). Rival may be any character (coach in Etap 9).
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';

export const VS_DURATION_MS = 2200;
export const VS_SKIP_AFTER_MS = 500;
export const VS_SLIDE_MS = 280;
export const VS_DROP_MS = 200;
export const VS_SHAKE_MS = 150;
export const VS_SHAKE_PX = 2;
export const VS_FLASH_MS = 60;

export const VS_ACTOR_SCALE = 2;
export const VS_PLAYER_FEET_Y = 150;
export const VS_RIVAL_FEET_Y = 150;
export const VS_PLAYER_X = 48;
export const VS_RIVAL_X = GAME_WIDTH - 48;
/** Centre Y of the name plate under each character. */
export const VS_LABEL_Y = 168;
/** Centre Y of “PIERWSZY OBROŃCA” under the rival name. */
export const VS_SUB_Y = 186;
export const VS_CENTER_X = Math.floor(GAME_WIDTH / 2);
export const VS_CENTER_Y = 100;

export const VS_EDGE_MARGIN = 2;

export const VS_TITLE = 'VS';
export const VS_FIRST_LABEL = 'PIERWSZY OBROŃCA';

export type Rect = { x: number; y: number; w: number; h: number };

/** Approximate PixelPlate size at native font size. */
export function vsPlateSize(text: string): { w: number; h: number } {
  return {
    w: Math.max(4, measureTextWidth(text) + 4),
    h: Math.max(4, FONT_LINE_HEIGHT + 2),
  };
}

/**
 * Clamp a preferred centre X so the plate stays ≥ VS_EDGE_MARGIN from
 * both screen edges.
 */
export function vsPlateCenterX(preferredCx: number, text: string): number {
  const { w } = vsPlateSize(text);
  const half = w / 2;
  const minCx = VS_EDGE_MARGIN + half;
  const maxCx = GAME_WIDTH - VS_EDGE_MARGIN - half;
  if (minCx > maxCx) return Math.floor(GAME_WIDTH / 2);
  return Math.min(maxCx, Math.max(minCx, preferredCx));
}

export function vsPlateRect(preferredCx: number, cy: number, text: string): Rect {
  const { w, h } = vsPlateSize(text);
  const cx = vsPlateCenterX(preferredCx, text);
  return {
    x: cx - w / 2,
    y: cy - h / 2,
    w,
    h,
  };
}

export function vsPlateOnScreen(rect: Rect, margin = VS_EDGE_MARGIN): boolean {
  return (
    rect.x >= margin &&
    rect.y >= margin &&
    rect.x + rect.w <= GAME_WIDTH - margin &&
    rect.y + rect.h <= GAME_HEIGHT - margin
  );
}

export function vsFitsScreen(): boolean {
  return (
    VS_PLAYER_X > 0 &&
    VS_RIVAL_X < GAME_WIDTH &&
    VS_LABEL_Y < GAME_HEIGHT &&
    VS_SUB_Y < GAME_HEIGHT
  );
}
