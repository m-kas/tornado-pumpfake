import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import {
  HUD_HEART_POZ_GAP,
  lastHeartRight,
  overlappingHudPairs,
  pozX,
} from './hudLayout';

/** Mirrors Hud MONEY_BADGE — keep in sync with src/ui/hud.ts (no Phaser in tests). */
const MONEY_BADGE = { w: 59, h: 9, x: 90, top: 11 } as const;

describe('HUD money badge layout', () => {
  it('is 59×9 at y 11–19 centred on x 90', () => {
    expect(MONEY_BADGE.w).toBe(59);
    expect(MONEY_BADGE.h).toBe(9);
    expect(MONEY_BADGE.x).toBe(90);
    expect(MONEY_BADGE.top).toBe(11);
    expect(MONEY_BADGE.top + MONEY_BADGE.h - 1).toBe(19);
  });

  it('keeps ≥1 px gap from POZ (row 1) and SERIA (row 2, x 2)', () => {
    const badgeLeft = MONEY_BADGE.x - MONEY_BADGE.w / 2;
    const badgeTop = MONEY_BADGE.top;
    const pozInkBottom = 1 + 8;
    expect(badgeTop - pozInkBottom).toBeGreaterThanOrEqual(1);
    const seriaRight = 2 + 8 * 6;
    expect(badgeLeft - seriaRight).toBeGreaterThanOrEqual(1);
  });
});

describe('HUD hearts + POZ', () => {
  it('fits CONFIG.lives hearts with ≥4 px before POZ', () => {
    expect(CONFIG.lives).toBe(4);
    expect(HUD_HEART_POZ_GAP).toBe(4);
    expect(pozX() - lastHeartRight()).toBeGreaterThanOrEqual(HUD_HEART_POZ_GAP);
  });

  it('keeps HUD labels and hearts from overlapping', () => {
    expect(overlappingHudPairs()).toEqual([]);
  });
});
