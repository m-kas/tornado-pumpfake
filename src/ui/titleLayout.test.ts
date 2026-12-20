import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../config';
import {
  GRAJ_TOP,
  TITLE_LINES,
  TITLE_MAX_W,
  TITLE_TOP,
  titleBounds,
  titleLetterBoxes,
  titleLineTop,
} from './titleLayout';
import { titleLineWidth } from '../gfx/titleLetters';

describe('titleLayout', () => {
  it('fits outline and extrusion in 180 − 2×4 px and stays off GRAJ', () => {
    expect(GAME_WIDTH).toBe(180);
    expect(TITLE_MAX_W).toBe(172);
    for (const line of TITLE_LINES) {
      expect(titleLineWidth(line), line).toBeLessThanOrEqual(TITLE_MAX_W);
    }
    const bounds = titleBounds();
    expect(bounds.x).toBeGreaterThanOrEqual(4);
    expect(bounds.x + bounds.w).toBeLessThanOrEqual(GAME_WIDTH - 4);
    expect(bounds.y).toBe(TITLE_TOP);
    expect(bounds.y + bounds.h).toBeLessThanOrEqual(GRAJ_TOP - 2);
    const line0 = titleLetterBoxes().filter((b) => b.line === 0);
    const line1 = titleLetterBoxes().filter((b) => b.line === 1);
    const bottom0 = Math.max(...line0.map((b) => b.y + b.h));
    const top1 = Math.min(...line1.map((b) => b.y));
    expect(top1 - bottom0).toBeGreaterThanOrEqual(2);
    expect(titleLineTop(1)).toBeGreaterThan(titleLineTop(0));
  });

  it('uses integer letter positions', () => {
    for (const box of titleLetterBoxes()) {
      expect(Number.isInteger(box.x)).toBe(true);
      expect(Number.isInteger(box.y)).toBe(true);
      expect(Number.isInteger(box.w)).toBe(true);
      expect(Number.isInteger(box.h)).toBe(true);
    }
  });
});
