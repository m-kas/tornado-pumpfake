import { GAME_WIDTH } from '../config';
import { FONT_LINE_GAP, FONT_LINE_HEIGHT, measureTextWidth, wrapOnSpaces } from '../gfx/fontGlyphs';

export const SELECT_COLS = 3;
export const SELECT_PAD = 6;
export const SELECT_GAP = 4;
export const CARD_W = Math.floor(
  (GAME_WIDTH - SELECT_PAD * 2 - SELECT_GAP * (SELECT_COLS - 1)) / SELECT_COLS,
);
export const CARD_H = 78;
export const CARD_INNER_PAD = 2;
export const CARD_NAME_MAX_W = CARD_W - CARD_INNER_PAD * 2;
/** Name block top inside the card. */
export const CARD_NAME_Y = 34;
/**
 * Bottom edge of the meta line (BitmapText origin Y = 1).
 * Keeps “rek · gry” inside the card, clear of the border.
 */
export const CARD_META_BOTTOM = CARD_H - 3;
/** Top of the meta line band (for fit checks). */
export const CARD_META_Y = CARD_META_BOTTOM - FONT_LINE_HEIGHT;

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

export function cardMetaLine(highScore: number, gamesPlayed: number): string {
  return `rek ${highScore} · gry ${gamesPlayed}`;
}

/** BitmapText size used for the meta line so it stays within CARD_W. */
export const CARD_META_SIZE = 4;

export function cardMetaWidth(highScore: number, gamesPlayed: number): number {
  return measureTextWidth(cardMetaLine(highScore, gamesPlayed)) * (CARD_META_SIZE / 6);
}

export function cardTextFits(name: string): boolean {
  const lines = cardNameLines(name).split('\n');
  if (lines.length > 2) return false;
  for (const line of lines) {
    if (measureTextWidth(line) > CARD_NAME_MAX_W) return false;
  }
  return cardNameBottom(name) <= CARD_META_Y;
}
