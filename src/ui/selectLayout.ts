/**
 * Arcade player-select layout (Etap 8b) — pure geometry for tests.
 * 180×320, no scroll, ≥2 px gaps, integer positions.
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';

export const SELECT_MIN_GAP = 2;

/** Top chrome: title + mute icons. */
export const SELECT_HEADER_H = 18;
export const SELECT_TITLE_Y = Math.floor(SELECT_HEADER_H / 2);

/** Stage band under the title (~110 px). */
export const SELECT_STAGE_TOP = SELECT_HEADER_H + SELECT_MIN_GAP;
export const SELECT_STAGE_H = 110;
export const SELECT_STAGE_BOTTOM = SELECT_STAGE_TOP + SELECT_STAGE_H;

/** Tile grid: 14 players, 5×3, tiles ≥ 32×22. */
export const SELECT_TILE_COLS = 5;
export const SELECT_TILE_ROWS = 3;
export const SELECT_TILE_GAP = SELECT_MIN_GAP;
export const SELECT_TILE_W = 32;
export const SELECT_TILE_H = 28;
export const SELECT_TILE_PAD_X = Math.floor(
  (GAME_WIDTH -
    SELECT_TILE_COLS * SELECT_TILE_W -
    SELECT_TILE_GAP * (SELECT_TILE_COLS - 1)) /
    2,
);

export const SELECT_GRID_TOP = SELECT_STAGE_BOTTOM + SELECT_MIN_GAP * 2;
export const SELECT_GRID_H =
  SELECT_TILE_ROWS * SELECT_TILE_H + SELECT_TILE_GAP * (SELECT_TILE_ROWS - 1);
export const SELECT_GRID_BOTTOM = SELECT_GRID_TOP + SELECT_GRID_H;

/** Bottom bar with LOSUJ / GRAJ. */
export const SELECT_FOOTER_H = 44;
export const SELECT_FOOTER_TOP = GAME_HEIGHT - SELECT_FOOTER_H;
export const SELECT_BTN_W = 76;
export const SELECT_BTN_H = 28;
export const SELECT_BTN_Y = SELECT_FOOTER_TOP + Math.floor(SELECT_FOOTER_H / 2);
export const SELECT_BTN_PAD = 8;

/** Stage actor: full body ×2. */
export const SELECT_ACTOR_SCALE = 2;
export const SELECT_ACTOR_CX = Math.floor(GAME_WIDTH / 2);
/** Feet on the stage floor band. */
export const SELECT_ACTOR_FEET_Y = SELECT_STAGE_TOP + 78;
export const SELECT_PLAQUE_Y = SELECT_STAGE_TOP + 88;
export const SELECT_META_Y = SELECT_PLAQUE_Y + FONT_LINE_HEIGHT + 2;

/** Native BitmapText size (matches install PIXEL). */
export const SELECT_NATIVE_SIZE = 6;
export const SELECT_TITLE_SIZE = SELECT_NATIVE_SIZE;
export const SELECT_PLAQUE_SIZE = SELECT_NATIVE_SIZE * 2;
export const SELECT_TILE_NUMBER_SIZE = SELECT_NATIVE_SIZE * 2;

export type Rect = { x: number; y: number; w: number; h: number };

export function tileRect(index: number): Rect {
  const col = index % SELECT_TILE_COLS;
  const row = Math.floor(index / SELECT_TILE_COLS);
  return {
    x: SELECT_TILE_PAD_X + col * (SELECT_TILE_W + SELECT_TILE_GAP),
    y: SELECT_GRID_TOP + row * (SELECT_TILE_H + SELECT_TILE_GAP),
    w: SELECT_TILE_W,
    h: SELECT_TILE_H,
  };
}

export function tileCenter(index: number): { x: number; y: number } {
  const r = tileRect(index);
  return { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
}

/** Cursor move on the 5×3 grid; clamps to [0, count). */
export function moveTileCursor(
  index: number,
  dx: number,
  dy: number,
  count: number,
): number {
  if (count <= 0) return 0;
  const cols = SELECT_TILE_COLS;
  let col = index % cols;
  let row = Math.floor(index / cols);
  col = Math.min(cols - 1, Math.max(0, col + dx));
  row = Math.max(0, row + dy);
  let next = row * cols + col;
  if (next >= count) {
    // Land on last tile of the incomplete row.
    next = count - 1;
  }
  return next;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function gapBetween(a: Rect, b: Rect): number {
  if (rectsOverlap(a, b)) return 0;
  const dx = a.x + a.w <= b.x ? b.x - (a.x + a.w) : b.x + b.w <= a.x ? a.x - (b.x + b.w) : 0;
  const dy = a.y + a.h <= b.y ? b.y - (a.y + a.h) : b.y + b.h <= a.y ? a.y - (b.y + b.h) : 0;
  if (dx > 0 && dy > 0) return Math.min(dx, dy);
  return dx + dy;
}

export function headerRect(): Rect {
  return { x: 0, y: 0, w: GAME_WIDTH, h: SELECT_HEADER_H };
}

export function stageRect(): Rect {
  return { x: 0, y: SELECT_STAGE_TOP, w: GAME_WIDTH, h: SELECT_STAGE_H };
}

export function gridRect(): Rect {
  return {
    x: SELECT_TILE_PAD_X,
    y: SELECT_GRID_TOP,
    w: SELECT_TILE_COLS * SELECT_TILE_W + SELECT_TILE_GAP * (SELECT_TILE_COLS - 1),
    h: SELECT_GRID_H,
  };
}

export function footerRect(): Rect {
  return { x: 0, y: SELECT_FOOTER_TOP, w: GAME_WIDTH, h: SELECT_FOOTER_H };
}

export function losujButtonRect(): Rect {
  return {
    x: SELECT_BTN_PAD,
    y: SELECT_BTN_Y - Math.floor(SELECT_BTN_H / 2),
    w: SELECT_BTN_W,
    h: SELECT_BTN_H,
  };
}

export function grajButtonRect(): Rect {
  return {
    x: GAME_WIDTH - SELECT_BTN_PAD - SELECT_BTN_W,
    y: SELECT_BTN_Y - Math.floor(SELECT_BTN_H / 2),
    w: SELECT_BTN_W,
    h: SELECT_BTN_H,
  };
}

/** True when plaque / meta text fits the stage width with side pad. */
export function stageTextFits(text: string, size = SELECT_NATIVE_SIZE): boolean {
  const scale = size / SELECT_NATIVE_SIZE;
  return measureTextWidth(text) * scale <= GAME_WIDTH - 8;
}
