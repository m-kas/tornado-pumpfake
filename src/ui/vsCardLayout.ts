/**
 * VS level-up card geometry inside the court band (Etap 8d).
 * Pure layout — no Phaser. Same component hosts coach entry in Etap 9.
 */

import { GAME_WIDTH } from '../config';
import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';

/** Court band the card covers (HUD above stays visible). */
export const VS_CARD_TOP = 20;
export const VS_CARD_BOTTOM = 200;
export const VS_CARD_EDGE = 2;

export const VS_CARD_SLIDE_MS = 280;
export const VS_CARD_DROP_MS = 200;
/** VS lands ~0.3 s after the level fanfare. */
export const VS_CARD_VS_AFTER_MS = 300;
export const VS_CARD_SHAKE_MS = 150;
export const VS_CARD_SHAKE_PX = 2;
export const VS_CARD_FLASH_MS = 60;
/** Intro window: a tap here only finishes the animation. */
export const VS_CARD_ANIM_MS = 500;

export const VS_CARD_ACTOR_SCALE = 2;
export const VS_CARD_PLAYER_X = 48;
export const VS_CARD_RIVAL_X = GAME_WIDTH - 48;
export const VS_CARD_FEET_Y = 130;
export const VS_CARD_LABEL_Y = 148;
export const VS_CARD_CAPTION_Y = 164;
export const VS_CARD_RIVALRY_Y = 178;
export const VS_CARD_TIP_Y = 192;
export const VS_CARD_LEVEL_Y = 30;
export const VS_CARD_CENTER_X = Math.floor(GAME_WIDTH / 2);
export const VS_CARD_CENTER_Y = 96;

export const VS_CARD_TITLE = 'VS';
export const VS_CARD_FIRST_CAPTION = 'PIERWSZY OBROŃCA';
export const VS_CARD_NEW_CAPTION = 'NOWY OBROŃCA';
export const VS_CARD_HINT = 'DOTKNIJ, ABY GRAĆ';

export type Rect = { x: number; y: number; w: number; h: number };

/** Level-up VS card only from level 2 (no defender on level 1). */
export function shouldShowVsCard(level: number): boolean {
  return level >= 2;
}

/** Caption under the rival: first defender vs every later change. */
export function vsCardCaption(level: number): string {
  return level <= 2 ? VS_CARD_FIRST_CAPTION : VS_CARD_NEW_CAPTION;
}

export function vsCardLevelTitle(level: number): string {
  return `POZIOM ${level}`;
}

/** Approximate PixelPlate size at native font size. */
export function vsCardPlateSize(text: string): { w: number; h: number } {
  return {
    w: Math.max(4, measureTextWidth(text) + 4),
    h: Math.max(4, FONT_LINE_HEIGHT + 2),
  };
}

/**
 * Clamp a preferred centre X so the plate stays ≥ VS_CARD_EDGE from
 * both screen edges.
 */
export function vsCardPlateCenterX(preferredCx: number, text: string): number {
  const { w } = vsCardPlateSize(text);
  const half = w / 2;
  const minCx = VS_CARD_EDGE + half;
  const maxCx = GAME_WIDTH - VS_CARD_EDGE - half;
  if (minCx > maxCx) return Math.floor(GAME_WIDTH / 2);
  return Math.min(maxCx, Math.max(minCx, preferredCx));
}

export function vsCardPlateRect(preferredCx: number, cy: number, text: string): Rect {
  const { w, h } = vsCardPlateSize(text);
  const cx = vsCardPlateCenterX(preferredCx, text);
  return {
    x: cx - w / 2,
    y: cy - h / 2,
    w,
    h,
  };
}

/** Plate fully inside the court band with the given margin. */
export function vsCardPlateInBand(rect: Rect, margin = VS_CARD_EDGE): boolean {
  return (
    rect.x >= margin &&
    rect.y >= VS_CARD_TOP + margin &&
    rect.x + rect.w <= GAME_WIDTH - margin &&
    rect.y + rect.h <= VS_CARD_BOTTOM - margin
  );
}

export function vsCardFitsCourt(): boolean {
  return (
    VS_CARD_PLAYER_X > 0 &&
    VS_CARD_RIVAL_X < GAME_WIDTH &&
    VS_CARD_FEET_Y > VS_CARD_TOP &&
    VS_CARD_FEET_Y < VS_CARD_BOTTOM &&
    VS_CARD_TIP_Y <= VS_CARD_BOTTOM - VS_CARD_EDGE &&
    VS_CARD_LEVEL_Y >= VS_CARD_TOP + VS_CARD_EDGE
  );
}
