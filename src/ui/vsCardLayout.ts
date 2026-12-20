/**
 * VS level-up card geometry inside the court band (Etap 8d).
 * Pure layout — no Phaser. Same component hosts coach entry in Etap 9.
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import {
  FONT_LINE_GAP,
  FONT_LINE_HEIGHT,
  measureTextWidth,
} from '../gfx/fontGlyphs';
import { wrapPointText } from './tutorialLayout';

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
export const VS_CARD_FEET_Y = 112;
export const VS_CARD_LABEL_Y = 123;
export const VS_CARD_CAPTION_Y = 139;
export const VS_CARD_RIVALRY_Y = 155;
export const VS_CARD_RIVALRY_X = 90;
/** Tip plate top edge; bottom must stay ≤ VS_CARD_TIP_BOTTOM_MAX. */
export const VS_CARD_TIP_TOP = 166;
export const VS_CARD_TIP_BOTTOM_MAX = 196;
export const VS_CARD_TIP_MAX_W = 164;
export const VS_CARD_TIP_INK_MAX = VS_CARD_TIP_MAX_W - 4;
/** Level title plate spans y 22–36 (mid 29). */
export const VS_CARD_LEVEL_Y = 29;
export const VS_CARD_CENTER_X = Math.floor(GAME_WIDTH / 2);
export const VS_CARD_CENTER_Y = 86;
/** VS drop starts here so its top edge stays ≥2 px below the POZIOM plate. */
export const VS_CARD_VS_START_Y = 56;
export const VS_CARD_VS_SIZE = 18;

/** Button-strip dim + dismiss hint (below the court band). */
export const VS_CARD_STRIP_TOP = VS_CARD_BOTTOM;
export const VS_CARD_STRIP_BOTTOM = GAME_HEIGHT;
export const VS_CARD_STRIP_ALPHA = 0.6;
export const VS_CARD_HINT_Y = 260;

export const VS_CARD_TITLE = 'VS';
export const VS_CARD_FIRST_CAPTION = 'PIERWSZY OBROŃCA';
export const VS_CARD_NEW_CAPTION = 'NOWY OBROŃCA';
export const VS_CARD_HINT = 'DOTKNIJ, ABY GRAĆ';
/** Worst-case rivalry line used when sizing a present rivalry plate. */
export const VS_CARD_RIVALRY_SAMPLE = 'TWOJE PKT NA NIM: 999 · BLOKI: 99';

export type Rect = { x: number; y: number; w: number; h: number };

export type VsCardLayoutInput = {
  tipLines: string[];
  hasCaption: boolean;
  hasRivalry: boolean;
  playerName: string;
  rivalName: string;
  /** Plate text when hasCaption (default FIRST — longest). */
  caption?: string;
  /** Plate text when hasRivalry (default sample — longest). */
  rivalry?: string;
  /** Level title plate text (default POZIOM 12 — widest digit pair). */
  levelTitle?: string;
};

export type VsCardLayoutResult = {
  level: Rect;
  player: Rect;
  rival: Rect;
  caption?: Rect;
  rivalry?: Rect;
  tip?: Rect;
  /** Final VS glyph bounds (centre at VS_CARD_CENTER_Y). */
  vs: Rect;
  /** VS glyph bounds at the start of the fall. */
  vsStart: Rect;
  feetY: number;
  playerX: number;
  rivalX: number;
  hintY: number;
};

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

/** Wrap a banner tip with the same splitter as the tutorial boards. */
export function vsCardTipLines(tip: string): string[] {
  const trimmed = tip.trim();
  if (!trimmed) return [];
  return wrapPointText(trimmed, VS_CARD_TIP_INK_MAX).filter((line) => line.length > 0);
}

/** Approximate PixelPlate size at native font size (optional multi-line). */
export function vsCardPlateSize(text: string): { w: number; h: number } {
  const lines = text.split('\n').filter((line) => line.length > 0);
  if (lines.length === 0) return { w: 4, h: 4 };
  const inkW = Math.max(...lines.map((line) => measureTextWidth(line)));
  const inkH =
    FONT_LINE_HEIGHT * lines.length + FONT_LINE_GAP * Math.max(0, lines.length - 1);
  return {
    w: Math.max(4, inkW + 4),
    h: Math.max(4, inkH + 2),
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

/** Tip plate: top edge fixed at VS_CARD_TIP_TOP, width capped at VS_CARD_TIP_MAX_W. */
export function vsCardTipPlateRect(tipLines: string[]): Rect | undefined {
  if (tipLines.length === 0) return undefined;
  const text = tipLines.join('\n');
  const { w, h } = vsCardPlateSize(text);
  const plateW = Math.min(VS_CARD_TIP_MAX_W, w);
  return {
    x: VS_CARD_CENTER_X - plateW / 2,
    y: VS_CARD_TIP_TOP,
    w: plateW,
    h,
  };
}

/** BitmapText “VS” bounds at the given centre Y (size VS_CARD_VS_SIZE). */
export function vsCardVsRect(centerY: number): Rect {
  const scale = VS_CARD_VS_SIZE / 6;
  const w = measureTextWidth(VS_CARD_TITLE) * scale;
  const h = FONT_LINE_HEIGHT * scale;
  return {
    x: VS_CARD_CENTER_X - w / 2,
    y: centerY - h / 2,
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

/** Axis-aligned gap between two rects (0 if they touch/overlap). */
export function vsCardRectGap(a: Rect, b: Rect): number {
  const gapX = Math.max(0, Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w)));
  const gapY = Math.max(0, Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h)));
  if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
    return 0;
  }
  // Separated on both axes → Chebyshev-style clearance for layout tests:
  // require ≥2 px on the separating axis that actually separates them.
  if (a.x < b.x + b.w && b.x < a.x + a.w) return gapY;
  if (a.y < b.y + b.h && b.y < a.y + a.h) return gapX;
  return Math.min(gapX, gapY);
}

/**
 * Pure VS card layout. Missing caption / rivalry / tip leave other
 * elements on their fixed Y positions.
 */
export function vsCardLayout(input: VsCardLayoutInput): VsCardLayoutResult {
  const levelTitle = input.levelTitle ?? 'POZIOM 12';
  const captionText = input.caption ?? VS_CARD_FIRST_CAPTION;
  const rivalryText = input.rivalry ?? VS_CARD_RIVALRY_SAMPLE;

  const level = vsCardPlateRect(VS_CARD_CENTER_X, VS_CARD_LEVEL_Y, levelTitle);
  const player = vsCardPlateRect(VS_CARD_PLAYER_X, VS_CARD_LABEL_Y, input.playerName);
  const rival = vsCardPlateRect(VS_CARD_RIVAL_X, VS_CARD_LABEL_Y, input.rivalName);
  const caption = input.hasCaption
    ? vsCardPlateRect(VS_CARD_RIVAL_X, VS_CARD_CAPTION_Y, captionText)
    : undefined;
  const rivalry = input.hasRivalry
    ? vsCardPlateRect(VS_CARD_RIVALRY_X, VS_CARD_RIVALRY_Y, rivalryText)
    : undefined;
  const tip = vsCardTipPlateRect(input.tipLines);

  return {
    level,
    player,
    rival,
    caption,
    rivalry,
    tip,
    vs: vsCardVsRect(VS_CARD_CENTER_Y),
    vsStart: vsCardVsRect(VS_CARD_VS_START_Y),
    feetY: VS_CARD_FEET_Y,
    playerX: VS_CARD_PLAYER_X,
    rivalX: VS_CARD_RIVAL_X,
    hintY: VS_CARD_HINT_Y,
  };
}

/** Sprite bounds at VS scale, feet on VS_CARD_FEET_Y. Height includes headroom. */
export function vsCardActorRect(cx: number, bodyHeight: number): Rect {
  const gridH = bodyHeight + 1;
  const h = gridH * VS_CARD_ACTOR_SCALE;
  const w = 16 * VS_CARD_ACTOR_SCALE;
  return {
    x: cx - w / 2,
    y: VS_CARD_FEET_Y - h,
    w,
    h,
  };
}

/** Collect present layout rects (for band / gap tests). */
export function vsCardLayoutRects(layout: VsCardLayoutResult): Rect[] {
  const rects: Rect[] = [layout.level, layout.player, layout.rival, layout.vs];
  if (layout.caption) rects.push(layout.caption);
  if (layout.rivalry) rects.push(layout.rivalry);
  if (layout.tip) rects.push(layout.tip);
  return rects;
}

export function vsCardFitsCourt(): boolean {
  const vsStart = vsCardVsRect(VS_CARD_VS_START_Y);
  return (
    VS_CARD_PLAYER_X > 0 &&
    VS_CARD_RIVAL_X < GAME_WIDTH &&
    VS_CARD_FEET_Y > VS_CARD_TOP &&
    VS_CARD_FEET_Y < VS_CARD_BOTTOM &&
    VS_CARD_TIP_TOP >= VS_CARD_TOP + VS_CARD_EDGE &&
    VS_CARD_TIP_BOTTOM_MAX <= VS_CARD_BOTTOM - VS_CARD_EDGE &&
    VS_CARD_LEVEL_Y >= VS_CARD_TOP + VS_CARD_EDGE &&
    vsStart.y >= VS_CARD_TOP &&
    vsCardRectGap(vsCardPlateRect(VS_CARD_CENTER_X, VS_CARD_LEVEL_Y, 'POZIOM 12'), vsStart) >=
      VS_CARD_EDGE
  );
}
