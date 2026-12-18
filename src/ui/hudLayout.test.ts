import { describe, expect, it } from 'vitest';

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

  it('keeps ≥1 px gap from POZ (row 1, x 70) and SERIA (row 2, x 2)', () => {
    const badgeLeft = MONEY_BADGE.x - MONEY_BADGE.w / 2;
    const badgeTop = MONEY_BADGE.top;
    // Capitals ink rows 2–8 of the 11-row cell; POZ at y=1 → ink bottom ≈ 9.
    const pozInkBottom = 1 + 8;
    expect(badgeTop - pozInkBottom).toBeGreaterThanOrEqual(1);
    // SERIA at x=2; "SERIA 99" ≈ 48 px wide → ends ~50. Badge left at 60.5.
    const seriaRight = 2 + 8 * 6;
    expect(badgeLeft - seriaRight).toBeGreaterThanOrEqual(1);
  });
});
