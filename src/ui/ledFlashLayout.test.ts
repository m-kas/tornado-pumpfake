import { describe, expect, it } from 'vitest';
import { LED_FLASH } from '../logic/ledBoardText';
import { COURT } from '../gfx/court';
import { GAME_WIDTH } from '../config';
import {
  ledBackboardSpan,
  ledFlashBands,
  ledFlashFits,
  ledFlashLitXs,
} from './ledFlashLayout';

describe('ledFlashLayout', () => {
  it('derives backboard edges from COURT.hoopX + COURT.backboardW', () => {
    const span = ledBackboardSpan();
    expect(span.x0).toBe(COURT.hoopX - Math.floor(COURT.backboardW / 2));
    expect(span.x1 - span.x0).toBe(COURT.backboardW);
    const bands = ledFlashBands();
    expect(bands.left).toEqual({ x0: 0, x1: span.x0 });
    expect(bands.right).toEqual({ x0: span.x1, x1: GAME_WIDTH });
  });

  it('fits every LED_FLASH slogan in both side bands with no ink under the backboard', () => {
    const { backboard } = ledFlashBands();
    for (const slogan of Object.values(LED_FLASH)) {
      expect(ledFlashFits(slogan), slogan).toBe(true);
      const xs = ledFlashLitXs(slogan);
      expect(xs.length, slogan).toBeGreaterThan(0);
      for (const x of xs) {
        expect(x < backboard.x0 || x >= backboard.x1, `${slogan} x=${x}`).toBe(true);
      }
    }
  });
});
