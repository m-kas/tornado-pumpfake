import { describe, expect, it } from 'vitest';
import { BUTTON_AREA_HEIGHT, GAME_HEIGHT } from '../config';
import {
  ACTION_SHOOT_H,
  ACTION_SHOOT_W,
  ACTION_SMALL_H,
  ACTION_SMALL_W,
  BUTTON_AREA_TOP,
  BUTTON_MIN_GAP,
  actionButtonRect,
  allActionRects,
  gapBetween,
  isIntegerRect,
} from './buttonLayout';

describe('action button layout', () => {
  it('uses integer sizes and positions inside y 200–320 with ≥2 px gaps', () => {
    expect(ACTION_SMALL_W).toBe(77);
    expect(ACTION_SMALL_H).toBe(50);
    expect(ACTION_SHOOT_W).toBe(84);
    expect(ACTION_SHOOT_H).toBe(57);
    expect(BUTTON_AREA_TOP).toBe(200);
    expect(GAME_HEIGHT).toBe(320);
    expect(BUTTON_AREA_HEIGHT).toBe(120);

    const rects = allActionRects();
    const keys = ['fake', 'drive', 'crossover', 'shoot'] as const;
    for (const key of keys) {
      const r = rects[key];
      expect(isIntegerRect(r), key).toBe(true);
      expect(r.y).toBeGreaterThanOrEqual(BUTTON_AREA_TOP);
      expect(r.y + r.h).toBeLessThanOrEqual(GAME_HEIGHT);
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(180);
    }
    expect(gapBetween(rects.crossover, rects.drive)).toBeGreaterThanOrEqual(BUTTON_MIN_GAP);
    expect(gapBetween(rects.crossover, rects.fake)).toBeGreaterThanOrEqual(BUTTON_MIN_GAP);
    expect(gapBetween(rects.drive, rects.shoot)).toBeGreaterThanOrEqual(BUTTON_MIN_GAP);
    expect(gapBetween(rects.fake, rects.shoot)).toBeGreaterThanOrEqual(BUTTON_MIN_GAP);
    expect(actionButtonRect('shoot').w).toBe(84);
  });

  it('places CROSS top-left, DRIVE top-right, FAKE bottom-left, SHOOT bottom-right', () => {
    expect(actionButtonRect('crossover').y).toBeLessThan(actionButtonRect('fake').y);
    expect(actionButtonRect('drive').y).toBeLessThan(actionButtonRect('shoot').y);
    expect(actionButtonRect('crossover').x).toBeLessThan(actionButtonRect('drive').x);
    expect(actionButtonRect('fake').x).toBeLessThan(actionButtonRect('shoot').x);
  });
});
