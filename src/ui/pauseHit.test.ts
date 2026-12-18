import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../config';
import { pozX, HUD_CHAR_W } from './hudLayout';
import { isPauseHit, PAUSE_HIT, pauseHitBox, pauseIconCenter } from './pauseHit';

describe('pause HUD hit', () => {
  it('is at least 24×20 between POZ and the clock', () => {
    const hit = pauseHitBox();
    expect(hit.w).toBeGreaterThanOrEqual(24);
    expect(hit.h).toBeGreaterThanOrEqual(20);
    expect(hit.w).toBe(PAUSE_HIT.w);
    expect(hit.h).toBe(PAUSE_HIT.h);

    const afterPoz = pozX() + 6 * HUD_CHAR_W;
    const clockLeft = GAME_WIDTH - 2 - 4 * HUD_CHAR_W;
    expect(hit.x).toBeGreaterThanOrEqual(afterPoz);
    expect(hit.x + hit.w).toBeLessThanOrEqual(clockLeft);

    const center = pauseIconCenter();
    expect(isPauseHit(center.x, center.y)).toBe(true);
    expect(isPauseHit(0, 0)).toBe(false);
  });
});
