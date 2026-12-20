import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import {
  capClouds,
  capTrail,
  dustEnabled,
  dustPixelAt,
  dustPixelCount,
  makeDustCloud,
  starLifeMs,
  starPoses,
  trailDue,
  trailEnabled,
  trailLineAt,
} from './charFx';

describe('character effects', () => {
  it('builds a light dust cloud of 4–6 pixels that lives about 250 ms, at most 2 clouds', () => {
    expect(dustPixelCount('normal')).toBeGreaterThanOrEqual(4);
    expect(dustPixelCount('normal')).toBeLessThanOrEqual(6);
    expect(dustPixelCount('fall')).toBe(8);
    const cloud = makeDustCloud('normal', 40, 180, () => 0.2);
    expect(cloud).toHaveLength(dustPixelCount('normal'));
    for (const pixel of cloud) {
      expect(Number.isInteger(pixel.x)).toBe(true);
      expect(Number.isInteger(pixel.y)).toBe(true);
      expect(pixel.travel).toBeGreaterThanOrEqual(CONFIG.fx.dustSpreadMinPx);
      expect(pixel.travel).toBeLessThanOrEqual(CONFIG.fx.dustSpreadMaxPx);
    }
    const mid = dustPixelAt(cloud[0]!, 120);
    expect(mid.alive).toBe(true);
    expect(Number.isInteger(mid.x)).toBe(true);
    expect(dustPixelAt(cloud[0]!, CONFIG.fx.dustLifeMs).alive).toBe(false);
    expect(CONFIG.fx.dustLifeMs).toBe(250);
    const kept = capClouds([1, 2, 3]);
    expect(kept).toEqual([2, 3]);
    expect(kept.length).toBeLessThanOrEqual(CONFIG.fx.dustMaxClouds);
  });

  it('places ankle-breaker stars on integer pixels for about 1.2 s', () => {
    expect(starLifeMs(false)).toBe(1200);
    expect(starLifeMs(true)).toBe(1000);
    for (let age = 0; age < CONFIG.fx.starsMs; age += 40) {
      const poses = starPoses(age, 90, 100, false);
      expect(poses).not.toBeNull();
      expect(poses).toHaveLength(3);
      for (const star of poses ?? []) {
        expect(Number.isInteger(star.x)).toBe(true);
        expect(Number.isInteger(star.y)).toBe(true);
        expect(star.frame === 0 || star.frame === 1).toBe(true);
      }
    }
    expect(starPoses(CONFIG.fx.starsMs, 90, 100, false)).toBeNull();
    const stillA = starPoses(0, 90, 100, true);
    const stillB = starPoses(400, 90, 100, true);
    expect(stillA?.map((s) => `${s.x},${s.y}`)).toEqual(stillB?.map((s) => `${s.x},${s.y}`));
  });

  it('spawns a drive trail only in the run phase, at most 4 lines', () => {
    expect(trailDue(0, 400, -1, 0, false)).toBe(true);
    expect(trailDue(100, 400, 0, 60, false)).toBe(true);
    expect(trailDue(100, 400, 80, 100, false)).toBe(false);
    expect(trailDue(300, 400, 200, 300, false)).toBe(false);
    expect(trailDue(0, 400, -1, 0, true)).toBe(false);
    const lines = capTrail(
      [0, 1, 2, 3, 4].map((i) => ({ ...trailLineAt(40, 180, 0, -1, 5), bornAt: i })),
    );
    expect(lines).toHaveLength(4);
    const line = trailLineAt(40, 180, 50, -20, 5);
    expect(line.w === 1 || line.h === 1).toBe(true);
    expect(line.w * line.h).toBeGreaterThanOrEqual(4);
    expect(line.w * line.h).toBeLessThanOrEqual(6);
  });

  it('turns dust and trail off under reduced motion and keeps stars', () => {
    expect(dustEnabled(true)).toBe(false);
    expect(trailEnabled(true)).toBe(false);
    expect(dustEnabled(false)).toBe(true);
    expect(trailEnabled(false)).toBe(true);
  });
});
