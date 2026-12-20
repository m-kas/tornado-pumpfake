/**
 * Action-button geometry (Etap 8f). Integer sizes and positions.
 * Centers match the old 2×2 pad, already whole pixels.
 */

import { BUTTON_AREA_HEIGHT, GAME_HEIGHT, GAME_WIDTH } from '../config';

export const BUTTON_AREA_TOP = GAME_HEIGHT - BUTTON_AREA_HEIGHT;
export const BUTTON_MIN_GAP = 2;
export const BUTTON_PAD = 4;

export const ACTION_SMALL_W = 77;
export const ACTION_SMALL_H = 50;
export const ACTION_SHOOT_W = 84;
export const ACTION_SHOOT_H = 57;

/** Old pad centers: pad 4, cell 84×54. */
export const ACTION_CENTERS = {
  crossover: { x: 46, y: 231 },
  drive: { x: 134, y: 231 },
  fake: { x: 46, y: 289 },
  shoot: { x: 134, y: 289 },
} as const;

export type ActionKey = keyof typeof ACTION_CENTERS;

export type Rect = { x: number; y: number; w: number; h: number };

export function actionButtonSize(key: ActionKey): { w: number; h: number } {
  if (key === 'shoot') return { w: ACTION_SHOOT_W, h: ACTION_SHOOT_H };
  return { w: ACTION_SMALL_W, h: ACTION_SMALL_H };
}

/** Top-left of the rest pose. Odd widths sit 1 px left of a half-pixel center. */
export function actionButtonRect(key: ActionKey): Rect {
  const { w, h } = actionButtonSize(key);
  const c = ACTION_CENTERS[key];
  return {
    x: c.x - Math.floor(w / 2),
    y: c.y - Math.floor(h / 2),
    w,
    h,
  };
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

export function allActionRects(): Record<ActionKey, Rect> {
  return {
    fake: actionButtonRect('fake'),
    drive: actionButtonRect('drive'),
    crossover: actionButtonRect('crossover'),
    shoot: actionButtonRect('shoot'),
  };
}

export function isIntegerRect(r: Rect): boolean {
  return Number.isInteger(r.x) && Number.isInteger(r.y) && Number.isInteger(r.w) && Number.isInteger(r.h);
}

export { GAME_WIDTH, BUTTON_AREA_HEIGHT };
