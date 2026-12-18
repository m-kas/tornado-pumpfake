/**
 * Pure court-label geometry for the shot meter, OPEN marker and result plates.
 * No Phaser — shared by GameScene placement and unit tests.
 */

import { GAME_WIDTH } from '../config';
import { ATK, ballInHand } from '../gfx/actors';
import { GLYPH_W } from '../gfx/fontGlyphs';

export type Rect = { x: number; y: number; w: number; h: number };

/** Solid ball body inside the 6×6 sheet (transparent outer ring). */
export const BALL_BODY = 4;

/** Shot meter track size (matches ShotMeter). */
export const METER_W = 56;
export const METER_H = 6;

/** Cell width of the 5×11 bitmap font at 1:1. */
const CELL = GLYPH_W + 1;

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Meter centre: `player.y − height − 14`, raised further if needed so the
 * track stays clear of every ATK ball (Etap 6c §1).
 */
export function meterCenterY(playerY: number, spriteHeight: number): number {
  const byFormula = playerY - spriteHeight - 14;
  const clear = highestBallTop(playerY) - 1 - METER_H / 2;
  return Math.min(byFormula, clear);
}

export function meterRect(playerX: number, playerY: number, spriteHeight: number): Rect {
  const cy = meterCenterY(playerY, spriteHeight);
  return { x: playerX - METER_W / 2, y: cy - METER_H / 2, w: METER_W, h: METER_H };
}

/** Approximate PixelPlate size for centred arcade copy at default font size. */
export function plateSize(text: string): { w: number; h: number } {
  const lines = text.split('\n');
  const maxChars = Math.max(1, ...lines.map((line) => line.length));
  const lineH = 12;
  const gap = lines.length > 1 ? 2 : 0;
  const labelH = lines.length * lineH + Math.max(0, lines.length - 1) * gap;
  const labelW = maxChars * CELL;
  return { w: Math.max(4, labelW + 4), h: Math.max(4, labelH + 2) };
}

export function ballRect(playerX: number, playerY: number, frame: number): Rect | null {
  const offset = ballInHand(frame);
  if (!offset) return null;
  return {
    x: playerX + offset.x - BALL_BODY / 2,
    y: playerY + offset.y - BALL_BODY / 2,
    w: BALL_BODY,
    h: BALL_BODY,
  };
}

/** Highest ball top among ATK frames that hold the ball (feet-anchored). */
export function highestBallTop(playerY: number): number {
  let top = playerY;
  for (const frame of Object.values(ATK)) {
    const rect = ballRect(0, playerY, frame);
    if (rect) top = Math.min(top, rect.y);
  }
  return top;
}

/**
 * OPEN plate centre Y so its bottom edge sits ≥ `gap` px above every ATK
 * ball (covers fake frames and gather / lay-up). Hidden while charging.
 */
export function openCenterY(playerY: number, gap = 2): number {
  const { h } = plateSize('OPEN');
  return highestBallTop(playerY) - gap - h / 2;
}

/** Bottom of OPEN must clear fake-frame balls by ≥ `gap` (Etap 6c §1). */
export function openClearsFakeBalls(playerY: number, gap = 2): boolean {
  const openY = openCenterY(playerY, gap);
  const { h } = plateSize('OPEN');
  const openBottom = openY + h / 2;
  for (const frame of [ATK.fakeSet, ATK.fakeFace, ATK.fakePump, ATK.fakeBack]) {
    const ball = ballRect(0, playerY, frame);
    if (ball && openBottom > ball.y - gap) return false;
  }
  return true;
}

/** Result plate Y band after a lay-up (attacker under the hoop). */
export const RESULT_LAYUP_Y = 140;

/**
 * Court-label centre Y candidates (Etap 6d §6): mid court, low wing, above rim.
 * Pick the first band whose plate does not hit attacker / defender / ball.
 */
export const LABEL_BANDS_Y = [96, 140, 34] as const;

/** First band whose centred plate misses every obstacle; falls back to mid. */
export function pickLabelCenterY(
  plate: { w: number; h: number },
  obstacles: readonly Rect[],
  centerX = GAME_WIDTH / 2,
  bands: readonly number[] = LABEL_BANDS_Y,
): number {
  for (const cy of bands) {
    const rect: Rect = {
      x: centerX - plate.w / 2,
      y: cy - plate.h / 2,
      w: plate.w,
      h: plate.h,
    };
    if (!obstacles.some((o) => rectsOverlap(rect, o))) return cy;
  }
  return bands[0] ?? 96;
}

/** Hold times for arcade result / quality plates (Etap 6c §8). */
export function resultHoldMs(text: string): number {
  const lines = text.split('\n').filter((line) => line.length > 0).length;
  return lines >= 2 ? 1100 : 800;
}

/** Pixel font cell width used by plate estimates (exported for tests). */
export const FONT_CELL_W = CELL;
