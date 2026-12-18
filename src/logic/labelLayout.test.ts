import { describe, expect, it } from 'vitest';
import { ATK, ballInHand } from '../gfx/actors';
import { COURT } from '../gfx/court';
import {
  ballRect,
  meterRect,
  openCenterY,
  openClearsFakeBalls,
  plateSize,
  rectsOverlap,
  resultHoldMs,
} from './labelLayout';

describe('labelLayout', () => {
  const feetY = COURT.playerFeetY;
  const feetX = COURT.sideLeft;

  it('keeps the ball off the shot meter and OPEN for every ATK hold frame', () => {
    for (const height of [22, 24, 26] as const) {
      const meter = meterRect(feetX, feetY, height);
      const openY = openCenterY(feetY);
      const open = plateSize('OPEN');
      const openRect = {
        x: feetX - open.w / 2,
        y: openY - open.h / 2,
        w: open.w,
        h: open.h,
      };

      for (const frame of Object.values(ATK)) {
        if (ballInHand(frame) === null) continue;
        const ball = ballRect(feetX, feetY, frame);
        expect(ball).not.toBeNull();
        expect(rectsOverlap(meter, ball!)).toBe(false);
        expect(rectsOverlap(openRect, ball!)).toBe(false);
      }
    }
  });

  it('places OPEN at least 2 px above the highest fake-frame ball', () => {
    expect(openClearsFakeBalls(feetY, 2)).toBe(true);
  });

  it('holds multi-line results longer than single-line ones', () => {
    expect(resultHoldMs('BLOCKED!')).toBe(800);
    expect(resultHoldMs('BLOCKED!\nrzut bez OPEN')).toBe(1100);
  });
});
