import { describe, expect, it } from 'vitest';
import { HUD_PAUSE_ICON_X } from './pauseHit';
import { isPauseHit, PAUSE_HIT, pauseHitBox, pauseIconCenter } from './pauseHit';
import { hudClockBox, HUD_LONGEST } from './hudLayout';

describe('pause HUD hit', () => {
  it('is at least 24×20 around the pause icon at x ≈ 141', () => {
    const hit = pauseHitBox();
    expect(hit.w).toBeGreaterThanOrEqual(24);
    expect(hit.h).toBeGreaterThanOrEqual(20);
    expect(hit.w).toBe(PAUSE_HIT.w);
    expect(hit.h).toBe(PAUSE_HIT.h);

    const center = pauseIconCenter();
    expect(center.x).toBe(HUD_PAUSE_ICON_X);
    expect(isPauseHit(center.x, center.y)).toBe(true);
    expect(isPauseHit(0, 0)).toBe(false);

    const clock = hudClockBox(HUD_LONGEST.clock);
    expect(hit.x + hit.w + 2).toBeLessThanOrEqual(clock.x);
  });
});
