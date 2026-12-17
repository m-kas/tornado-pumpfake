import { GAME_WIDTH } from '../config';
import { FONT_LINE_GAP, FONT_LINE_HEIGHT, measureTextWidth, wrapOnSpaces } from '../gfx/fontGlyphs';

export const SELECT_COLS = 3;
export const SELECT_PAD = 6;
export const SELECT_GAP = 4;
export const CARD_W = Math.floor(
  (GAME_WIDTH - SELECT_PAD * 2 - SELECT_GAP * (SELECT_COLS - 1)) / SELECT_COLS,
);
/** Tall enough for portrait + ×2 number + 2-line name + native meta. */
export const CARD_H = 84;
export const CARD_INNER_PAD = 2;
export const CARD_NAME_MAX_W = CARD_W - CARD_INNER_PAD * 2;

/** Matches PIXEL in install.ts — native BitmapText size for the 5×11 font. */
export const CARD_NATIVE_SIZE = 6;
/** Big jersey number: native font ×2. */
export const CARD_NUMBER_SIZE = CARD_NATIVE_SIZE * 2;
export const CARD_NUMBER_Y = 18;
export const CARD_NUMBER_H = FONT_LINE_HEIGHT * (CARD_NUMBER_SIZE / CARD_NATIVE_SIZE);
/** Name starts just under the number band (no overlap). */
export const CARD_NAME_Y = CARD_NUMBER_Y + CARD_NUMBER_H;

/**
 * Bottom edge of the meta line (BitmapText origin Y = 1).
 * Keeps “rek · gry” inside the card, clear of the border.
 */
export const CARD_META_BOTTOM = CARD_H - 3;
/** Top of the meta line band (for fit checks). */
export const CARD_META_Y = CARD_META_BOTTOM - FONT_LINE_HEIGHT;

/** Meta row at native ×1 only (no fractional scale). */
export const CARD_META_SIZE = CARD_NATIVE_SIZE;

export function cardNameLines(name: string): string {
  return wrapOnSpaces(name, CARD_NAME_MAX_W);
}

export function cardNameHeight(name: string): number {
  const lines = cardNameLines(name).split('\n');
  if (lines.length <= 0) return 0;
  return lines.length * FONT_LINE_HEIGHT + Math.max(0, lines.length - 1) * FONT_LINE_GAP;
}

export function cardNameBottom(name: string): number {
  return CARD_NAME_Y + cardNameHeight(name);
}

/** Full “rek · gry” when it fits; otherwise “rek N” only. */
export function cardMetaLine(highScore: number, gamesPlayed: number): string {
  const full = `rek ${highScore} · gry ${gamesPlayed}`;
  if (measureTextWidth(full) <= CARD_NAME_MAX_W) return full;
  return `rek ${highScore}`;
}

export function cardMetaWidth(highScore: number, gamesPlayed: number): number {
  return measureTextWidth(cardMetaLine(highScore, gamesPlayed));
}

export function cardTextFits(name: string): boolean {
  const lines = cardNameLines(name).split('\n');
  if (lines.length > 2) return false;
  for (const line of lines) {
    if (measureTextWidth(line) > CARD_NAME_MAX_W) return false;
  }
  return cardNameBottom(name) <= CARD_META_Y;
}

/** Axis-aligned band of the jersey number inside the card. */
export function cardNumberRect(): { x: number; y: number; w: number; h: number } {
  return { x: CARD_INNER_PAD, y: CARD_NUMBER_Y, w: CARD_NAME_MAX_W, h: CARD_NUMBER_H };
}

/** Axis-aligned band of the name block for a given roster name. */
export function cardNameRect(name: string): { x: number; y: number; w: number; h: number } {
  return { x: CARD_INNER_PAD, y: CARD_NAME_Y, w: CARD_NAME_MAX_W, h: cardNameHeight(name) };
}

export function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
