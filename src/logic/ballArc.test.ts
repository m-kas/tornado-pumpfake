import { describe, expect, it } from 'vitest';
import { ballArcPoint } from './ballArc';

describe('ballArcPoint', () => {
  it('starts at the release point and ends at the hoop', () => {
    expect(ballArcPoint(0, 48, 150, 90, 30, 36)).toEqual({ x: 48, y: 150 });
    expect(ballArcPoint(1, 48, 150, 90, 30, 36)).toEqual({ x: 90, y: 30 });
  });

  it('peaks above the straight line on a single parameter', () => {
    const mid = ballArcPoint(0.5, 48, 150, 90, 30, 36);
    const chordY = (150 + 30) / 2;
    expect(mid.x).toBe(69);
    expect(mid.y).toBeCloseTo(chordY - 36);
    expect(mid.y).toBeLessThan(chordY);
  });
});
