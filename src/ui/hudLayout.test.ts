import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import {
  HUD_CAPSULE,
  HUD_HEART,
  HUD_HEART_X0,
  HUD_HEARTS_W,
  HUD_LONGEST,
  heartsCenterX,
  hudPairsCloserThan,
} from './hudLayout';
import {
  HEART_BEAT_SCALE,
  HEART_RECOVER_SCALE,
  HEART_SPLIT_DX,
  HEART_SPLIT_DY,
  heartPoseBounds,
  lastHeartBeatScale,
  lifeLostPose,
  lifeRestoredPose,
} from './heartAnim';
import { pauseHitBox } from './pauseHit';

describe('HUD 8e layout', () => {
  it('centres 4 hearts of 7×6 on x 90 with step 9', () => {
    expect(CONFIG.lives).toBe(4);
    expect(HUD_HEART.w).toBe(7);
    expect(HUD_HEART.h).toBe(6);
    expect(HUD_HEART.step).toBe(9);
    expect(HUD_HEARTS_W).toBe(34);
    expect(HUD_HEART_X0).toBe(73);
    expect(Math.abs(heartsCenterX() - 90)).toBeLessThanOrEqual(1);
  });

  it('keeps a 3 px capsule margin and 2 px above MONEY BALL', () => {
    expect(HUD_CAPSULE.x).toBe(HUD_HEART_X0 - 3);
    expect(HUD_CAPSULE.y).toBe(0);
    expect(HUD_CAPSULE.h).toBe(9);
    expect(11 - (HUD_CAPSULE.y + HUD_CAPSULE.h)).toBe(2);
  });

  it('keeps every HUD pair ≥2 px apart at 1–4 hearts, with and without MONEY BALL', () => {
    for (const lives of [1, 2, 3, 4]) {
      for (const moneyBall of [true, false]) {
        expect(
          hudPairsCloserThan(2, {
            lives,
            moneyBall,
            score: HUD_LONGEST.score,
            streak: HUD_LONGEST.streak,
            level: HUD_LONGEST.level,
            clock: HUD_LONGEST.clock,
          }),
          `lives=${lives} money=${moneyBall}`,
        ).toEqual([]);
      }
    }
  });

  it('keeps the pause hit ≥24×20 around x 141', () => {
    const hit = pauseHitBox();
    expect(hit.w).toBeGreaterThanOrEqual(24);
    expect(hit.h).toBeGreaterThanOrEqual(20);
  });
});

describe('HUD heart animations stay in y 0–19', () => {
  const x = HUD_HEART_X0;
  const y = HUD_HEART.y;

  function assertBand(box: { y: number; h: number }): void {
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.h).toBeLessThanOrEqual(19);
  }

  it('split peak stays inside the HUD band', () => {
    const pose = lifeLostPose(600 + 150);
    expect(pose.splitting).toBe(true);
    const box = heartPoseBounds(x, y, HUD_HEART.w, HUD_HEART.h, pose);
    expect(Math.abs(pose.leftDx)).toBeLessThanOrEqual(HEART_SPLIT_DX);
    expect(pose.leftDy).toBeLessThanOrEqual(HEART_SPLIT_DY);
    assertBand(box);
  });

  it('recover peak scale 1.3 stays inside the HUD band', () => {
    const pose = lifeRestoredPose(0);
    expect(pose.scale).toBeCloseTo(HEART_RECOVER_SCALE);
    assertBand(heartPoseBounds(x, y, HUD_HEART.w, HUD_HEART.h, pose));
  });

  it('last-heart beat peak stays inside the HUD band', () => {
    const scale = lastHeartBeatScale(45);
    expect(scale).toBeGreaterThan(1);
    expect(scale).toBeLessThanOrEqual(HEART_BEAT_SCALE + 0.001);
    assertBand(
      heartPoseBounds(x, y, HUD_HEART.w, HUD_HEART.h, {
        leftDx: 0,
        leftDy: 0,
        rightDx: 0,
        rightDy: 0,
        scale,
        alpha: 1,
        flash: false,
      }),
    );
  });

  it('reduced-motion poses snap: lost is done immediately when skipped by caller', () => {
    expect(lifeLostPose(0).done).toBe(false);
    expect(lifeRestoredPose(0).done).toBe(false);
    expect(lifeLostPose(10_000).done).toBe(true);
    expect(lifeRestoredPose(10_000).done).toBe(true);
  });
});
