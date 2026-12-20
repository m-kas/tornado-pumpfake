/**
 * Arcade player-select layout (Etap 8b) — pure geometry for tests.
 * 180×320, no scroll, ≥2 px gaps, integer positions.
 *
 * Court y20–104 · feet y102 · name plate from y108 · stats y134 · tiles y150.
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';

export const SELECT_MIN_GAP = 2;

/** Top chrome: title + mute icons. */
export const SELECT_HEADER_H = 18;
export const SELECT_TITLE_Y = Math.floor(SELECT_HEADER_H / 2);

/** Court band under the title (y20–104). */
export const SELECT_STAGE_TOP = 20;
export const SELECT_STAGE_BOTTOM = 104;
export const SELECT_STAGE_H = SELECT_STAGE_BOTTOM - SELECT_STAGE_TOP;

/** Tile grid: 14 players, 5×3, tiles ≥ 32×22. */
export const SELECT_TILE_COLS = 5;
export const SELECT_TILE_ROWS = 3;
/** 3 px so a selected tile’s 2 px shadow and 1 px lift still leave a 1 px gap. */
export const SELECT_TILE_GAP = 3;
export const SELECT_TILE_W = 32;
export const SELECT_TILE_H = 26;
export const SELECT_TILE_PAD_X = Math.floor(
  (GAME_WIDTH -
    SELECT_TILE_COLS * SELECT_TILE_W -
    SELECT_TILE_GAP * (SELECT_TILE_COLS - 1)) /
    2,
);

export const SELECT_GRID_TOP = 150;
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

/** Stage actor: full body ×3. */
export const SELECT_ACTOR_SCALE = 3;
export const SELECT_ACTOR_CX = Math.floor(GAME_WIDTH / 2);
/** Feet on the court floor. */
export const SELECT_ACTOR_FEET_Y = 102;

/** Extra empty row above the head so the outline is not clipped. */
export const SELECT_ACTOR_HEADROOM = 1;

/** True when a player of this body height, drawn at select scale, stays in the court band. */
export function selectActorFitsStage(height: number): boolean {
  const spriteH = (height + SELECT_ACTOR_HEADROOM) * SELECT_ACTOR_SCALE;
  const top = SELECT_ACTOR_FEET_Y - spriteH;
  return top >= SELECT_STAGE_TOP && SELECT_ACTOR_FEET_Y <= SELECT_STAGE_BOTTOM;
}

/** Name plate top (double-size text on dark plate under court). */
export const SELECT_PLAQUE_TOP = 108;
/** Stats line top. */
export const SELECT_META_Y = 134;

/** Max ink width for the one-line stats row. */
export const SELECT_STATS_MAX_W = 172;

/** Native BitmapText size (matches install PIXEL). */
export const SELECT_NATIVE_SIZE = 6;
export const SELECT_TITLE_SIZE = SELECT_NATIVE_SIZE;
export const SELECT_PLAQUE_SIZE = SELECT_NATIVE_SIZE * 2;
export const SELECT_TILE_NUMBER_SIZE = SELECT_NATIVE_SIZE * 2;

/** Pump-fake confirm: name! plate hold before VS. */
export const SELECT_CONFIRM_HOLD_MS = 400;
export const SELECT_CONFIRM_FLASH_MS = 60;

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * Name plate under the court: double-size ink + 4 px horizontal pad.
 * Vertical size matches the glyph line (no extra pad) so y108→y134 keeps a 2 px gap.
 */
export function selectPlaqueSize(text: string, size = SELECT_PLAQUE_SIZE): { w: number; h: number } {
  const scale = size / SELECT_NATIVE_SIZE;
  const labelW = measureTextWidth(text) * scale;
  const labelH = FONT_LINE_HEIGHT * scale;
  return { w: Math.max(4, Math.ceil(labelW) + 4), h: Math.max(4, Math.ceil(labelH)) };
}

/** Centre Y so the plate’s top sits at SELECT_PLAQUE_TOP. */
export function selectPlaqueCenterY(text: string): number {
  const { h } = selectPlaqueSize(text);
  return SELECT_PLAQUE_TOP + Math.floor(h / 2);
}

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

/** Occupied pixels including shadow, and lift when selected. */
export function tileVisualRect(index: number, selected: boolean): Rect {
  const r = tileRect(index);
  if (selected) {
    return { x: r.x, y: r.y - 1, w: r.w + 2, h: r.h + 1 + 2 };
  }
  return { x: r.x, y: r.y, w: r.w + 1, h: r.h + 1 };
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

export const SELECT_STAR_PX = 5;

/** Gold star on a player tile, inset 2 px from the top-right corner. */
export function selectTileStarRect(tile: Rect): Rect {
  return {
    x: tile.x + tile.w - SELECT_MIN_GAP - SELECT_STAR_PX,
    y: tile.y + SELECT_MIN_GAP,
    w: SELECT_STAR_PX,
    h: SELECT_STAR_PX,
  };
}

/** Star sitting 2 px to the right of the name plate. */
export function selectPlaqueStarRect(text: string): Rect {
  const size = selectPlaqueSize(text);
  const plateX = SELECT_ACTOR_CX - Math.floor(size.w / 2);
  return {
    x: plateX + size.w + SELECT_MIN_GAP,
    y: SELECT_PLAQUE_TOP + Math.floor((size.h - SELECT_STAR_PX) / 2),
    w: SELECT_STAR_PX,
    h: SELECT_STAR_PX,
  };
}

/** True when plaque / meta text fits the stage width with side pad. */
export function stageTextFits(text: string, size = SELECT_NATIVE_SIZE): boolean {
  const scale = size / SELECT_NATIVE_SIZE;
  return measureTextWidth(text) * scale <= GAME_WIDTH - 8;
}

/** Stats line must fit SELECT_STATS_MAX_W (172 px). */
export function statsLineFits(text: string): boolean {
  return measureTextWidth(text) <= SELECT_STATS_MAX_W;
}
